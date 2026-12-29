"use client"

import { useRef, useState, type PointerEvent } from "react"
import { RotateCw } from "lucide-react"

type Face = { src: string; alt: string; width: number; height: number }

const MAX_HEIGHT = "55dvh"
// Movement below this is a tap, which turns the card over.
const TAP_DISTANCE = 6
const DEGREES_PER_PIXEL = 0.6
// A drag past this many degrees completes the turn; a shorter one springs back.
const TURN_THRESHOLD = 40

const FACE_CLASS = "absolute inset-0 size-full rounded-xl object-cover [backface-visibility:hidden]"

/** A two-sided picture card, turned by tap, drag or keyboard. It takes the shape of the side facing up. */
export function FlipCard({ front, back }: { front: Face; back: Face }) {
  const [turns, setTurns] = useState(0)
  // Degrees added by the drag in progress, or null when the card is at rest.
  const [drag, setDrag] = useState<number | null>(null)
  const startX = useRef(0)
  const dragged = useRef(false)

  const isBack = turns % 2 !== 0
  const face = isBack ? back : front

  function handlePointerDown(event: PointerEvent<HTMLButtonElement>) {
    event.currentTarget.setPointerCapture(event.pointerId)
    startX.current = event.clientX
    dragged.current = false
    setDrag(0)
  }

  function handlePointerMove(event: PointerEvent) {
    if (drag === null) return
    const distance = event.clientX - startX.current
    if (Math.abs(distance) >= TAP_DISTANCE) dragged.current = true
    if (dragged.current) setDrag(distance * DEGREES_PER_PIXEL)
  }

  function handlePointerUp() {
    if (drag !== null && Math.abs(drag) >= TURN_THRESHOLD) setTurns(turns + Math.sign(drag))
    setDrag(null)
  }

  return (
    <button
      type="button"
      aria-label={`Rotate card. Showing: ${face.alt}`}
      onClick={() => { if (!dragged.current) setTurns(turns + 1); dragged.current = false }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={() => setDrag(null)}
      style={{ aspectRatio: `${face.width} / ${face.height}`, width: `min(100%, calc(${MAX_HEIGHT} * ${face.width / face.height}))` }}
      className="relative mx-auto block cursor-grab touch-pan-y select-none rounded-xl transition-[width,aspect-ratio] duration-500 [perspective:1400px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:cursor-grabbing motion-reduce:transition-none"
    >
      <span
        style={{ transform: `rotateY(${turns * 180 + (drag ?? 0)}deg)` }}
        className={`absolute inset-0 [transform-style:preserve-3d] motion-reduce:transition-none ${drag === null ? "transition-transform duration-500 ease-out" : ""}`}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={front.src} alt="" draggable={false} className={FACE_CLASS} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={back.src} alt="" draggable={false} className={`${FACE_CLASS} [transform:rotateY(180deg)]`} />
      </span>
      <span aria-hidden="true" className="pointer-events-none absolute bottom-3 right-3 inline-flex size-10 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-lg"><RotateCw className="size-5" /></span>
    </button>
  )
}
