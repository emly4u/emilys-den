"use client"

import { useEffect } from "react"
import { incrementView, syncIfDue } from "@/app/actions/gallery"

/**
 * Pages are served from the CDN cache, so per-visit work is requested by the browser:
 * counting a view on image pages, or the throttled Drive sync on gallery pages.
 */
export function VisitPing({ imageId }: { imageId?: number }) {
  useEffect(() => {
    const ping = imageId === undefined ? syncIfDue() : incrementView(imageId)
    ping.catch(() => {
      // Best effort: a failed ping must never affect the page.
    })
  }, [imageId])

  return null
}
