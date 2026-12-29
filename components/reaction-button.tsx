"use client"

import { Heart, ThumbsDown } from "lucide-react"
import type { ReactionDirection } from "@/lib/reactions"

export function ReactionButton({ direction, count, active, pending, onClick }: { direction: ReactionDirection; count: number; active: boolean; pending: boolean; onClick: () => void }) {
  const isLike = direction === "like"
  return <button type="button" aria-label={`${isLike ? "Like" : "Dislike"} image (${count})`} aria-pressed={active} disabled={pending} onClick={(event) => { event.preventDefault(); event.stopPropagation(); onClick() }} className={`inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border px-3 text-sm font-semibold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-wait disabled:opacity-60 ${active ? "border-primary bg-primary text-primary-foreground" : "border-border/80 bg-background/85 text-foreground backdrop-blur-md hover:border-primary/70 hover:bg-primary/15"}`}>
    {isLike ? <Heart className={active ? "fill-current" : ""} aria-hidden="true" /> : <ThumbsDown aria-hidden="true" />}
    <span>{count}</span>
  </button>
}
