export type ReactionDirection = "like" | "dislike"
export type ReactionResult = { like: number; dislike: number; active: ReactionDirection | null }

// A plain request, not a server action: an action that sets the visitor cookie makes
// Next.js re-render the page, which resets the gallery.
export async function reactToImage(imageId: number, direction: ReactionDirection): Promise<ReactionResult> {
  const response = await fetch("/api/reaction", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ imageId, direction }),
  })
  if (!response.ok) throw new Error(`Reaction failed: ${response.status}`)
  return response.json()
}
