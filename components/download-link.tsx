"use client"

import { useState } from "react"
import { Download } from "lucide-react"
import { incrementDownload } from "@/app/actions/gallery"
import { getDriveDownloadUrl, type ImageWithCount } from "@/lib/images"

export type DownloadableImage = Pick<ImageWithCount, "id" | "driveFileId" | "name" | "downloads">

/** Downloads the original from Drive, counts it, and shows the running total. */
export function DownloadLink({ image, className }: { image: DownloadableImage; className?: string }) {
  const [added, setAdded] = useState(0)

  function countDownload() {
    setAdded((current) => current + 1)
    incrementDownload(image.id).catch(() => setAdded((current) => current - 1))
  }

  return (
    <a href={getDriveDownloadUrl(image.driveFileId)} download={image.name} target="_blank" rel="noopener noreferrer" onClick={countDownload} className={className}>
      <Download className="size-4" aria-hidden="true" />
      Download
      <span aria-label={`${image.downloads + added} downloads`}>({(image.downloads + added).toLocaleString("en-US")})</span>
    </a>
  )
}
