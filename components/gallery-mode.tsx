"use client"

import { useEffect, useRef, useState, type TouchEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { ArrowLeft, ArrowRight, Loader2, X } from "lucide-react"
import { DownloadLink } from "@/components/download-link"
import { ModalDialog } from "@/components/modal-dialog"
import { ReactionButton } from "@/components/reaction-button"
import { buttonVariants } from "@/components/ui/button"
import { FULL_IMAGE_WIDTH, getDriveImageUrl, getImageTitle, type ImageWithCount } from "@/lib/images"
import type { ReactionDirection } from "@/lib/reactions"

const SWIPE_DISTANCE = 50
// Fetch the next batch this many images before the end, so browsing never stalls.
const LOAD_AHEAD = 5

const NAV_BUTTON = "inline-flex min-h-12 items-center gap-2 rounded-full border border-border bg-card px-5 font-semibold text-foreground shadow-lg hover:border-primary disabled:opacity-40"

export function GalleryMode({ images, startIndex, hasMore, loadMore, activeReaction, pendingReaction, onReact, onClose }: {
  images: ImageWithCount[]
  startIndex: number
  hasMore: boolean
  loadMore: () => void
  activeReaction: (imageId: number) => ReactionDirection | null
  pendingReaction: number | null
  onReact: (imageId: number, direction: ReactionDirection) => void
  onClose: () => void
}) {
  const [index, setIndex] = useState(startIndex)
  const [loadedId, setLoadedId] = useState<number | null>(null)
  const touchStartX = useRef(0)

  const image = images[index]
  const next = images[index + 1]

  useEffect(() => {
    if (hasMore && index >= images.length - LOAD_AHEAD) loadMore()
  }, [hasMore, images.length, index, loadMore])

  // Preload only the next image, so moving forward is instant without flooding Google.
  useEffect(() => {
    if (!next || loadedId !== image.id) return
    const preload = new window.Image()
    preload.referrerPolicy = "no-referrer"
    preload.src = getDriveImageUrl(next.driveFileId, FULL_IMAGE_WIDTH)
  }, [image.id, loadedId, next])

  function move(delta: number) {
    setIndex((current) => Math.min(Math.max(current + delta, 0), images.length - 1))
  }

  function handleTouchEnd(event: TouchEvent) {
    const distance = event.changedTouches[0].clientX - touchStartX.current
    if (Math.abs(distance) >= SWIPE_DISTANCE) move(distance < 0 ? 1 : -1)
  }

  const title = getImageTitle(image)

  return (
    <ModalDialog
      aria-label="Gallery mode"
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") move(-1)
        if (event.key === "ArrowRight") move(1)
      }}
      className="fixed inset-0 m-0 flex h-dvh max-h-none w-screen max-w-none flex-col gap-3 bg-background/95 p-3 text-foreground backdrop-blur-md md:p-5"
    >
      <div className="flex items-center justify-between gap-4">
        <p className="min-w-0 truncate font-medium">
          <span className="mr-3 text-sm text-muted-foreground" aria-live="polite">{index + 1} / {images.length}{hasMore ? "+" : ""}</span>
          {title}
        </p>
        <button type="button" onClick={onClose} className={NAV_BUTTON}><X aria-hidden="true" /> Close</button>
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center"
        onClick={(event) => { if (event.target === event.currentTarget) onClose() }}
        onTouchStart={(event) => { touchStartX.current = event.changedTouches[0].clientX }}
        onTouchEnd={handleTouchEnd}
      >
        {loadedId !== image.id && <Loader2 className="absolute size-8 animate-spin text-muted-foreground" aria-label="Loading image" />}
        <Image key={image.id} src={getDriveImageUrl(image.driveFileId, FULL_IMAGE_WIDTH)} alt={title} width={1400} height={1400} referrerPolicy="no-referrer" unoptimized loading="eager" onLoad={() => setLoadedId(image.id)} onError={() => setLoadedId(image.id)} className="h-auto max-h-full w-auto max-w-full rounded-2xl object-contain" />
      </div>

      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => move(-1)} disabled={index === 0} className={NAV_BUTTON}><ArrowLeft aria-hidden="true" /> Previous</button>
        <button type="button" onClick={() => move(1)} disabled={!next} className={NAV_BUTTON}>Next <ArrowRight aria-hidden="true" /></button>
        {(["like", "dislike"] as const).map((direction) => (
          <ReactionButton key={direction} direction={direction} count={direction === "like" ? image.likeCount : image.dislikeCount} active={activeReaction(image.id) === direction} pending={pendingReaction === image.id} onClick={() => onReact(image.id, direction)} />
        ))}
        <DownloadLink key={image.id} image={image} className={buttonVariants({ variant: "outline", className: "gap-2" })} />
        <Link href={`/image/${image.id}`} prefetch={false} className={buttonVariants({ variant: "outline" })}>Open details</Link>
      </div>
    </ModalDialog>
  )
}
