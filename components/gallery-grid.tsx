"use client"

import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from "react"
import Image from "next/image"
import Link from "next/link"
import { Check, Download, Eye, Images, Loader2, Maximize2, MessageCircle } from "lucide-react"
import { MotionImage } from "@/components/animation-toggle"
import { GalleryMode } from "@/components/gallery-mode"
import { ReactionButton } from "@/components/reaction-button"
import { loadMoreImages } from "@/app/actions/gallery"
import { reactToImage, type ReactionDirection } from "@/lib/reactions"
import { getDriveImageUrl, getImageTitle, GRID_IMAGE_WIDTH, type ImageSort, type ImageWithCount } from "@/lib/images"
import { buttonVariants } from "@/components/ui/button"

function tiltCard(event: ReactPointerEvent<HTMLElement>) {
  const card = event.currentTarget
  const bounds = card.getBoundingClientRect()
  const rotateX = ((event.clientY - bounds.top) / bounds.height - 0.5) * -7
  const rotateY = ((event.clientX - bounds.left) / bounds.width - 0.5) * 7
  card.style.transform = `perspective(1000px) translateY(-8px) scale(1.015) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`
}

function resetCardTilt(event: ReactPointerEvent<HTMLElement>) {
  event.currentTarget.style.removeProperty("transform")
}

const EMPTY_PRELOAD_URLS: string[] = []

export function GalleryGrid({ initialImages, initialHasMore, preloadUrls = EMPTY_PRELOAD_URLS, initialOffset = 0, sort }: { initialImages: ImageWithCount[]; initialHasMore: boolean; preloadUrls?: string[]; initialOffset?: number; sort: ImageSort }) {
  const [images, setImages] = useState(initialImages)
  const [hasMore, setHasMore] = useState(initialHasMore)
  const [loading, setLoading] = useState(false)
  // Index gallery mode opened at, or null while it is closed.
  const [galleryStart, setGalleryStart] = useState<number | null>(null)
  const [pendingReaction, setPendingReaction] = useState<number | null>(null)
  const [reactionState, setReactionState] = useState<Record<number, ReactionDirection | null>>({})
  const [cachedCount, setCachedCount] = useState(0)
  const sentinelRef = useRef<HTMLDivElement>(null)
  const loadingRef = useRef(false)
  const preloadedUrls = useRef(new Set<string>())

  useEffect(() => { setImages(initialImages); setHasMore(initialHasMore) }, [initialImages, initialHasMore])
  const loadMore = useCallback(async () => {
    if (loadingRef.current || !hasMore) return
    loadingRef.current = true; setLoading(true)
    try { const page = await loadMoreImages(sort, initialOffset + images.length); setImages((prev) => { const seen = new Set(prev.map((i) => i.id)); return [...prev, ...page.images.filter((i) => !seen.has(i.id))] }); setHasMore(page.hasMore) } finally { loadingRef.current = false; setLoading(false) }
  }, [hasMore, images.length, initialOffset, sort])
  useEffect(() => { const el = sentinelRef.current; if (!el || !hasMore) return; const observer = new IntersectionObserver((entries) => { if (entries[0]?.isIntersecting) loadMore() }, { rootMargin: "600px" }); observer.observe(el); return () => observer.disconnect() }, [hasMore, loadMore])

  useEffect(() => {
    let cancelled = false
    async function preloadAll() {
      if (!("caches" in window)) return
      const cache = await caches.open("emilys-den-images-v1")
      let count = 0
      setCachedCount(0)
      for (const url of preloadUrls) {
        if (cancelled) return
        if (!preloadedUrls.current.has(url)) {
          try {
            if (!(await cache.match(url))) await cache.add(url)
            preloadedUrls.current.add(url)
          } catch { continue }
        }
        count += 1
        setCachedCount(count)
      }
    }
    preloadAll()
    return () => { cancelled = true }
  }, [preloadUrls])

  async function react(imageId: number, direction: ReactionDirection) {
    if (pendingReaction === imageId) return
    const previous = images.find((image) => image.id === imageId)
    if (!previous) return
    const previousActive = reactionState[imageId] ?? null
    const apply = (active: ReactionDirection | null, likeCount: number, dislikeCount: number) => {
      setReactionState((current) => ({ ...current, [imageId]: active }))
      setImages((current) => current.map((image) => image.id === imageId ? { ...image, likeCount, dislikeCount } : image))
    }
    const active = previousActive === direction ? null : direction
    const change = (name: ReactionDirection) => Number(active === name) - Number(previousActive === name)
    setPendingReaction(imageId)
    apply(active, previous.likeCount + change("like"), previous.dislikeCount + change("dislike"))
    try {
      const result = await reactToImage(imageId, direction)
      apply(result.active, result.like, result.dislike)
    } catch {
      apply(previousActive, previous.likeCount, previous.dislikeCount)
    } finally { setPendingReaction(null) }
  }

  return <>
    {cachedCount > 0 && <div className="fixed bottom-6 right-6 z-40 flex max-w-[calc(100vw-3rem)] items-center gap-4 rounded-3xl border border-primary/40 bg-card/85 p-3 pr-5 text-sm text-foreground/80 opacity-45 shadow-2xl shadow-background/50 backdrop-blur-xl transition-all duration-300 hover:border-primary/70 hover:bg-card/95 hover:opacity-100 hover:shadow-primary/15"><span className="relative flex size-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary/20 shadow-lg"><img src="/img/background.gif" alt="" aria-hidden="true" className="size-full object-cover" /></span><span><strong className="block text-foreground">Preloading the den</strong><span><span key={cachedCount} className="cache-counter">{cachedCount}</span> of {preloadUrls.length} images stored in cache</span></span><Check className="ml-auto shrink-0 text-primary" aria-hidden="true" /></div>}
    <div className="mb-6 flex justify-end"><button type="button" onClick={() => setGalleryStart(0)} className={buttonVariants({ variant: "outline", className: "gap-2 border-border/80 bg-card/80 px-4 py-2.5 shadow-sm hover:border-primary/70 hover:bg-primary/10" })}><Images aria-hidden="true" /> Gallery mode</button></div>
    <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {images.map((image, index) => <article key={image.id} data-gallery-card onPointerMove={tiltCard} onPointerLeave={resetCardTilt} className="group relative overflow-hidden rounded-2xl border border-border/70 bg-card shadow-md transition-[transform,box-shadow,border-color] duration-200 ease-out [transform-style:preserve-3d] will-change-transform hover:z-10 hover:border-primary/80 hover:shadow-2xl hover:shadow-primary/25">
        <Link href={`/image/${image.id}`} prefetch={false} className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-inset"><MotionImage><Image src={getDriveImageUrl(image.driveFileId, GRID_IMAGE_WIDTH)} alt={getImageTitle(image)} width={900} height={1100} referrerPolicy="no-referrer" sizes="(min-width: 1280px) 25vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" priority={index < 4} fetchPriority={index < 4 ? "high" : "auto"} unoptimized className="h-auto max-h-[76vh] min-h-80 w-full object-cover" /></MotionImage></Link>
        <button type="button" aria-label={`View ${getImageTitle(image)} in gallery mode`} onClick={() => setGalleryStart(index)} className="absolute right-3 top-3 inline-flex size-11 items-center justify-center rounded-full border border-border/80 bg-background/85 text-foreground shadow-sm backdrop-blur-md hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><Maximize2 className="size-5" aria-hidden="true" /></button>
        <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-background via-background/80 to-transparent p-4 pt-16"><Link href={`/image/${image.id}`} prefetch={false} className="min-w-0"><span className="line-clamp-2 text-sm font-semibold leading-5 text-foreground">{getImageTitle(image)}</span><span className="mt-1 flex items-center gap-2 text-xs text-muted-foreground"><Eye aria-hidden="true" />{image.views}<MessageCircle aria-hidden="true" />{image.commentCount}<Download aria-hidden="true" /><span aria-label={`${image.downloads} downloads`}>{image.downloads}</span></span></Link><div className="flex shrink-0 gap-2"><ReactionButton direction="like" count={image.likeCount} active={reactionState[image.id] === "like"} pending={pendingReaction === image.id} onClick={() => react(image.id, "like")} /><ReactionButton direction="dislike" count={image.dislikeCount} active={reactionState[image.id] === "dislike"} pending={pendingReaction === image.id} onClick={() => react(image.id, "dislike")} /></div></div>
      </article>)}
    </div>
    {hasMore && <div ref={sentinelRef} className="flex items-center justify-center py-12 text-muted-foreground" aria-live="polite">{loading && <span className="flex items-center gap-2 text-sm"><Loader2 className="animate-spin" aria-hidden="true" />Loading more images</span>}</div>}
    {galleryStart !== null && <GalleryMode images={images} startIndex={galleryStart} hasMore={hasMore} loadMore={loadMore} activeReaction={(id) => reactionState[id] ?? null} pendingReaction={pendingReaction} onReact={react} onClose={() => setGalleryStart(null)} />}
  </>
}
