import type { ImageRow } from "./db/schema"

// Shared image types/constants with NO database imports, so they are safe to
// import from client components (unlike lib/queries.ts, which pulls in `pg`).

export type ImageWithCount = ImageRow & { commentCount: number; likeCount: number; dislikeCount: number }

export type ImageSort = "new" | "popular" | "random"

export const IMAGES_PAGE_SIZE = 48

// Rendition widths requested from Google: cards in the feed, and the
// full-size view used by detail pages, gallery mode, metadata and the sitemap.
export const GRID_IMAGE_WIDTH = 640
export const FULL_IMAGE_WIDTH = 1600

// Image bytes are served by Google straight to the visitor (CORS-enabled and
// crawlable), so they never count against this deployment's data transfer.
export function getDriveImageUrl(driveFileId: string, width: number): string {
  return `https://lh3.googleusercontent.com/d/${encodeURIComponent(driveFileId)}=w${width}`
}

export function getGalleryPage(page?: string): number {
  const value = Number(page)
  return Number.isSafeInteger(value) && value > 0 && value <= 1_000_000 ? value : 1
}

export function getGalleryHref(page: number, sort: ImageSort = "new"): string {
  const params = new URLSearchParams()
  if (sort !== "new") params.set("sort", sort)
  if (page > 1) params.set("page", String(page))
  const query = params.toString()
  return query ? `/?${query}` : "/"
}

export type ImagesPage = {
  images: ImageWithCount[]
  hasMore: boolean
}
