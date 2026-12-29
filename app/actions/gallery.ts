"use server"

import { revalidatePath } from "next/cache"
import { after } from "next/server"
import { eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { comments, images } from "@/lib/db/schema"
import { getImages, type ImageSort, type ImagesPage } from "@/lib/queries"

export async function incrementView(imageId: number) {
  await db
    .update(images)
    .set({ views: sql`${images.views} + 1` })
    .where(eq(images.id, imageId))
}

export async function incrementDownload(imageId: number) {
  await db
    .update(images)
    .set({ downloads: sql`${images.downloads} + 1` })
    .where(eq(images.id, imageId))
}

export async function syncIfDue() {
  after(async () => {
    try {
      const { maybeSync } = await import("@/lib/sync")
      await maybeSync()
    } catch (err) {
      console.log("[v0] background sync error:", err instanceof Error ? err.message : String(err))
    }
  })
}

export async function loadMoreImages(sort: ImageSort, offset: number): Promise<ImagesPage> {
  return getImages(sort, { offset })
}

export async function addComment(imageId: number, formData: FormData) {
  const body = String(formData.get("body") ?? "").trim()
  const author = String(formData.get("author") ?? "").trim()

  if (!body) {
    return { error: "Comment cannot be empty." }
  }
  if (body.length > 2000) {
    return { error: "Comment is too long." }
  }

  await db.insert(comments).values({
    imageId,
    author: author ? author.slice(0, 60) : null,
    body: body.slice(0, 2000),
  })

  revalidatePath(`/image/${imageId}`)
  return { success: true }
}

export async function voteComment(commentId: number, imageId: number, direction: "up" | "down") {
  if (direction === "up") {
    await db
      .update(comments)
      .set({ upvotes: sql`${comments.upvotes} + 1` })
      .where(eq(comments.id, commentId))
  } else {
    await db
      .update(comments)
      .set({ downvotes: sql`${comments.downvotes} + 1` })
      .where(eq(comments.id, commentId))
  }

  revalidatePath(`/image/${imageId}`)
  return { success: true }
}

export async function triggerSync(): Promise<import("@/lib/sync").SyncResult & { error?: string }> {
if (!process.env.GCP_API_KEY) {
    return {
      scanned: 0,
      imported: 0,
      skipped: 0,
      importedNames: [],
      errors: [] as string[],
      error: "GCP_API_KEY is not set. Add it in Project Settings → Vars, then try again.",
    }
  }

  try {
    const { syncDriveImages } = await import("@/lib/sync")
    return await syncDriveImages()
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error"
    return {
      scanned: 0,
      imported: 0,
      skipped: 0,
      importedNames: [] as string[],
      errors: [] as string[],
      error: message,
    }
  }
}
