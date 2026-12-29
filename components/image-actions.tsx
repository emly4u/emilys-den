"use client"

import { useState } from "react"
import { Check, Copy, ExternalLink, MessageCircle, Share2 } from "lucide-react"
import { buttonVariants } from "@/components/ui/button"
import { DownloadLink, type DownloadableImage } from "@/components/download-link"
import { fetchImageAsPng } from "@/lib/image-png"

export function ImageActions({ image, imageName, driveUrl, imageUrl }: { image: DownloadableImage; imageName: string; driveUrl: string; imageUrl: string }) {
  const [copied, setCopied] = useState(false)
  const [imageLinkCopied, setImageLinkCopied] = useState(false)
  const [chatStatus, setChatStatus] = useState<string | null>(null)

  async function copyImageLink() {
    await navigator.clipboard.writeText(window.location.href)
    setImageLinkCopied(true)
    window.setTimeout(() => setImageLinkCopied(false), 1800)
  }

  async function shareImage() {
    const pageUrl = window.location.href
    if (navigator.share) {
      await navigator.share({ title: imageName, text: `Emily Kate — ${imageName}`, url: pageUrl })
      return
    }
    await navigator.clipboard.writeText(pageUrl)
    setCopied(true)
    window.setTimeout(() => setCopied(false), 1800)
  }

  async function sendToChatGPT() {
    const prompt = `This is Emily Kate, Age 19 from "${window.location.host}".`
    setChatStatus(null)

    try {
      const png = await fetchImageAsPng(imageUrl)

      if (navigator.clipboard?.write && typeof ClipboardItem !== "undefined") {
        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": new Blob([prompt], { type: "text/plain" }),
            "image/png": png,
          }),
        ])
        window.open(`https://chatgpt.com/?q=${encodeURIComponent(prompt)}`, "_blank", "noopener,noreferrer")
        setChatStatus("Image copied — paste it in ChatGPT")
      } else {
        throw new Error("Image clipboard is unavailable")
      }
    } catch {
      setChatStatus("Could not copy the image. Open it in Drive instead.")
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <a href={driveUrl} target="_blank" rel="noopener noreferrer" className={buttonVariants({ variant: "outline", className: "gap-2" })}>
        <ExternalLink className="size-4" aria-hidden="true" /> Open in Drive
      </a>
      <button type="button" onClick={copyImageLink} className={buttonVariants({ variant: "outline", className: "gap-2" })}>
        {imageLinkCopied ? <Check className="size-4" aria-hidden="true" /> : <Copy className="size-4" aria-hidden="true" />}
        {imageLinkCopied ? "Link copied" : "Copy image link"}
      </button>
      <DownloadLink image={image} className={buttonVariants({ variant: "outline", className: "gap-2" })} />
      <button type="button" onClick={shareImage} className={buttonVariants({ variant: "outline", className: "gap-2" })}>
        {copied ? <Check className="size-4" aria-hidden="true" /> : <Share2 className="size-4" aria-hidden="true" />}
        {copied ? "Link copied" : "Share"}
      </button>
      <button type="button" onClick={sendToChatGPT} className={buttonVariants({ variant: "outline", className: "gap-2" })}><MessageCircle className="size-4" aria-hidden="true" /> Send to ChatGPT</button>
      {chatStatus ? <span role="status" className="text-xs text-muted-foreground">{chatStatus}</span> : null}
      <a className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground" href={`https://x.com/intent/post?url=${encodeURIComponent(driveUrl)}`} target="_blank" rel="noopener noreferrer">Share on X</a>
      <a className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground" href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(driveUrl)}`} target="_blank" rel="noopener noreferrer">Facebook</a>
    </div>
  )
}

