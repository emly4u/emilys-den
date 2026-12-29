import { FULL_IMAGE_WIDTH, getDriveImageUrl } from "@/lib/images"
import { getImage } from "@/lib/queries"

export const dynamic = "force-dynamic"

// Kept for old external links. Redirects to Google instead of proxying, so image
// bytes never count against this deployment's data transfer.
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const imageId = Number(id)
  if (!Number.isSafeInteger(imageId) || imageId <= 0) return new Response("Not found", { status: 404 })

  const image = await getImage(imageId)
  if (!image) return new Response("Not found", { status: 404 })

  return new Response(null, {
    status: 308,
    headers: {
      Location: getDriveImageUrl(image.driveFileId, FULL_IMAGE_WIDTH),
      "Cache-Control": "public, max-age=86400, s-maxage=31536000",
    },
  })
}
