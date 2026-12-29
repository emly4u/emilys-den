import { createHash, randomUUID } from "node:crypto"
import { cookies } from "next/headers"
import { and, eq, sql } from "drizzle-orm"
import { db } from "@/lib/db"
import { imageReactions } from "@/lib/db/schema"
import type { ReactionResult } from "@/lib/reactions"

export async function POST(request: Request) {
  const { imageId, direction } = (await request.json().catch(() => null)) ?? {}
  if (!Number.isSafeInteger(imageId) || imageId <= 0 || (direction !== "like" && direction !== "dislike")) {
    return Response.json({ error: "Invalid reaction" }, { status: 400 })
  }

  const requestCookies = await cookies()
  let visitorId = requestCookies.get("den_visitor")?.value
  if (!visitorId) {
    visitorId = randomUUID()
    requestCookies.set("den_visitor", visitorId, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 })
  }
  const fingerprint = createHash("sha256")
    .update(`${visitorId}:${request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown"}`)
    .digest("hex")

  const existing = await db.query.imageReactions.findFirst({ where: and(eq(imageReactions.imageId, imageId), eq(imageReactions.fingerprint, fingerprint)) })
  if (existing && existing.direction === direction) {
    await db.delete(imageReactions).where(eq(imageReactions.id, existing.id))
  } else if (existing) {
    await db.update(imageReactions).set({ direction }).where(eq(imageReactions.id, existing.id))
  } else {
    await db.insert(imageReactions).values({ imageId, fingerprint, direction })
  }

  const counts = await db.select({ direction: imageReactions.direction, count: sql<number>`count(*)` }).from(imageReactions).where(eq(imageReactions.imageId, imageId)).groupBy(imageReactions.direction)
  const countOf = (name: string) => Number(counts.find((count) => count.direction === name)?.count ?? 0)
  return Response.json({
    like: countOf("like"),
    dislike: countOf("dislike"),
    active: existing?.direction === direction ? null : direction,
  } satisfies ReactionResult)
}
