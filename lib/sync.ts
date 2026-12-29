import { revalidatePath } from "next/cache"
import { inArray, sql } from "drizzle-orm"
import { db } from "./db"
import { images } from "./db/schema"

// How often a background sync is allowed to run.
export const SYNC_INTERVAL_MINUTES = 30
// If a claimed run never released the lock (e.g. crash), allow reclaim after this long.
const STALE_LOCK_MINUTES = 10

// The public Google Drive folder to import images from.
export const DRIVE_FOLDER_ID = "1oSuvUT50dWZK3EvWYa1JtR8N5_DSQZKs"

type DriveFile = {
  id: string
  name: string
  mimeType: string
}

const FOLDER_MIME_TYPE = "application/vnd.google-apps.folder"

/**
 * Lists the direct children of a single Drive folder (images and subfolders),
 * following pagination. Used by the recursive walk below.
 */
async function listFolderChildren(folderId: string, apiKey: string): Promise<DriveFile[]> {
  const children: DriveFile[] = []
  let pageToken: string | undefined

  do {
    const params = new URLSearchParams({
      q: `'${folderId}' in parents and trashed = false and (mimeType contains 'image/' or mimeType = '${FOLDER_MIME_TYPE}')`,
      key: apiKey,
      fields: "nextPageToken, files(id, name, mimeType)",
      pageSize: "1000",
      supportsAllDrives: "true",
      includeItemsFromAllDrives: "true",
    })
    if (pageToken) params.set("pageToken", pageToken)

    const res = await fetch(`https://www.googleapis.com/drive/v3/files?${params.toString()}`)
    if (!res.ok) {
      const text = await res.text()
      throw new Error(`Drive list failed (${res.status}): ${text}`)
    }
    const data = (await res.json()) as { files?: DriveFile[]; nextPageToken?: string }
    if (data.files) children.push(...data.files)
    pageToken = data.nextPageToken
  } while (pageToken)

  return children
}

function decodeHtml(value: string): string {
  return value
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
}

const IMAGE_EXTENSION = /\.(png|jpe?g|jfif|webp|gif|avif)$/i

/**
 * Fallback listing for the public folder view, used when no GCP_API_KEY is
 * configured. The public folder page renders the same direct children as the
 * Drive API (files and subfolders), so the same recursive walk applies.
 */
async function listFolderChildrenPublic(folderId: string): Promise<DriveFile[]> {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`, {
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`Drive folder listing failed (${res.status})`)

  const html = await res.text()
  const children: DriveFile[] = []
  for (const block of html.split('<div class="flip-entry"').slice(1)) {
    const id = block.match(/id="entry-([\w-]+)"/)?.[1]
    if (!id) continue
    const name = decodeHtml(block.match(/flip-entry-title">([^<]*)</)?.[1] ?? "")
    if (block.includes("/drive/folders/")) {
      children.push({ id, name, mimeType: FOLDER_MIME_TYPE })
      continue
    }
    const mimeType =
      block.match(/drive-thirdparty\.googleusercontent\.com\/16\/type\/(image\/[\w+.-]+)/)?.[1] ??
      (IMAGE_EXTENSION.test(name) ? "image/*" : null)
    if (mimeType) children.push({ id, name, mimeType })
  }
  return children
}

/**
 * Recursively lists all image files in the configured Drive folder and every
 * subfolder beneath it. Uses the Drive v3 API when GCP_API_KEY is set, and the
 * public folder view otherwise. The root folder must be shared as "Anyone with
 * the link".
 *
 * The Drive API has no "search descendants" operator, so we walk the folder
 * tree ourselves. A visited-set guards against cycles (shortcuts/aliases), and
 * file IDs are de-duplicated so an image reachable via two paths imports once.
 */
async function listDriveImages(apiKey: string | undefined): Promise<DriveFile[]> {
  const files: DriveFile[] = []
  const seenFileIds = new Set<string>()
  const visitedFolders = new Set<string>()
  const queue: string[] = [DRIVE_FOLDER_ID]

  while (queue.length > 0) {
    const folderId = queue.shift() as string
    if (visitedFolders.has(folderId)) continue
    visitedFolders.add(folderId)

    const children = apiKey ? await listFolderChildren(folderId, apiKey) : await listFolderChildrenPublic(folderId)
    for (const child of children) {
      if (child.mimeType === FOLDER_MIME_TYPE) {
        if (!visitedFolders.has(child.id)) queue.push(child.id)
      } else if (!seenFileIds.has(child.id)) {
        seenFileIds.add(child.id)
        files.push(child)
      }
    }
  }

  return files
}

export type SyncResult = {
  scanned: number
  imported: number
  skipped: number
  importedNames: string[]
  errors: string[]
}

/**
 * Imports NEW images from the Drive folder into Blob + the database.
 * Images already present (matched by drive_file_id) are skipped.
 */
export async function syncDriveImages(): Promise<SyncResult> {
  const driveFiles = await listDriveImages(process.env.GCP_API_KEY)
  const result: SyncResult = {
    scanned: driveFiles.length,
    imported: 0,
    skipped: 0,
    importedNames: [],
    errors: [],
  }

  if (driveFiles.length === 0) return result

  // Figure out which files already exist so we never re-import.
  const driveIds = driveFiles.map((f) => f.id)
  const existing = await db
    .select({ driveFileId: images.driveFileId })
    .from(images)
    .where(inArray(images.driveFileId, driveIds))
  const existingIds = new Set(existing.map((e) => e.driveFileId))

  const newFiles = driveFiles.filter((f) => !existingIds.has(f.id))
  result.skipped = driveFiles.length - newFiles.length

  // Insert in batches: one round trip per batch keeps a large first import
  // well inside the route's time limit.
  const BATCH_SIZE = 100
  for (let start = 0; start < newFiles.length; start += BATCH_SIZE) {
    const batch = newFiles.slice(start, start + BATCH_SIZE)
    try {
      const inserted = await db
        .insert(images)
        .values(
          batch.map((file) => ({
            driveFileId: file.id,
            name: file.name,
            // Keep only Google's resized thumbnail URL in the database. The original
            // file stays in Drive and is opened via driveFileId from the UI.
            blobUrl: `https://drive.google.com/thumbnail?id=${encodeURIComponent(file.id)}&sz=w1600`,
            contentType: file.mimeType,
          })),
        )
        .onConflictDoNothing()
        .returning({ id: images.id, name: images.name })

      for (const row of inserted) {
        // Clear a "not found" page cached before this image existed.
        revalidatePath(`/image/${row.id}`)
        result.importedNames.push(row.name)
      }
      result.imported += inserted.length
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err)
      result.errors.push(`${batch[0]?.name ?? "batch"}: ${message}`)
    }
  }

  if (result.imported > 0) {
    revalidatePath("/gallery/[sort]/[page]", "page")
    revalidatePath("/sitemap.xml")
  }

  return result
}

/**
 * Attempts to run a sync, but only if at least SYNC_INTERVAL_MINUTES have
 * passed since the last run. Uses a single atomic UPDATE to claim the run so
 * concurrent visitors can't trigger overlapping imports. This lets the
 * "every 30 minutes" behavior work on ANY Vercel plan (it's driven by traffic
 * rather than relying on a paid cron schedule).
 *
 * Returns the sync result if a run happened, or null if it was throttled.
 */
export async function maybeSync(): Promise<SyncResult | null> {
  // Atomically claim the run: only succeeds if enough time has passed and no
  // other run is currently in progress (or the previous one is stale).
  const claimed = await db.execute(sql`
    UPDATE sync_state
    SET running = true, last_run_at = now()
    WHERE id = 1
      AND (last_run_at IS NULL OR last_run_at < now() - (${SYNC_INTERVAL_MINUTES} || ' minutes')::interval)
      AND (running = false OR last_run_at < now() - (${STALE_LOCK_MINUTES} || ' minutes')::interval)
    RETURNING id
  `)

  const rows = (claimed as unknown as { rows?: unknown[] }).rows ?? (claimed as unknown as unknown[])
  const didClaim = Array.isArray(rows) ? rows.length > 0 : false
  if (!didClaim) return null

  try {
    return await syncDriveImages()
  } finally {
    // Release the lock; keep last_run_at set to the claim time so the next
    // eligible run is at least SYNC_INTERVAL_MINUTES away.
    await db.execute(sql`UPDATE sync_state SET running = false WHERE id = 1`)
  }
}
