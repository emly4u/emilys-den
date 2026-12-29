"use client"

import { useEffect, useState } from "react"
import { AtSign, Check, Copy, Heart, MessageCircle, Send, X } from "lucide-react"
import { FlipCard } from "@/components/flip-card"
import { ModalDialog } from "@/components/modal-dialog"
import { Button, buttonVariants } from "@/components/ui/button"
import { DISCORD_USERNAME, SESSION_ID, TELEGRAM_USERNAME, X_HANDLE, X_URL } from "@/lib/site"

const SEEN_KEY = "emilys-den-girlfriend-ad-seen"
const CARD_FRONT = {
  src: "/img/free-girlfriend.webp",
  alt: "AI-generated bride Emily Kate beside her contact details, which are repeated as links below",
  width: 1536,
  height: 1024,
}
const CARD_BACK = {
  src: "/img/free-girlfriend-back.webp",
  alt: "AI-generated portrait of Emily Kate as a bride holding white roses",
  width: 671,
  height: 895,
}

const CONTACT_CLASS = buttonVariants({ variant: "outline", className: "min-h-11 gap-2" })

function Contacts() {
  const [copied, setCopied] = useState<"discord" | "session" | null>(null)

  async function copy(contact: "discord" | "session", value: string) {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(contact)
    } catch {
      setCopied(null)
    }
  }

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex flex-wrap justify-center gap-2">
        <a href={`https://t.me/${TELEGRAM_USERNAME}`} target="_blank" rel="noopener noreferrer" className={CONTACT_CLASS}><Send aria-hidden="true" /> Telegram: {TELEGRAM_USERNAME}</a>
        {/* Discord has no public link for a username, so copy it and open Discord to add it. */}
        <a href="https://discord.com/channels/@me" target="_blank" rel="noopener noreferrer" onClick={() => copy("discord", DISCORD_USERNAME)} className={CONTACT_CLASS}>{copied === "discord" ? <Check aria-hidden="true" /> : <MessageCircle aria-hidden="true" />} Discord: {DISCORD_USERNAME}</a>
        <a href={X_URL} target="_blank" rel="noopener noreferrer" className={CONTACT_CLASS}><AtSign aria-hidden="true" /> X: {X_HANDLE}</a>
        <button type="button" onClick={() => copy("session", SESSION_ID)} className={CONTACT_CLASS}>{copied === "session" ? <Check aria-hidden="true" /> : <Copy aria-hidden="true" />} Copy Session ID</button>
      </div>
      <p role="status" className="min-h-5 text-sm text-muted-foreground">
        {copied === "discord" && "Discord username copied. Paste it into Add Friend."}
        {copied === "session" && "Session ID copied. Paste it into a new Session message."}
      </p>
    </div>
  )
}

/** Header button for the "Free Girlfriend" ad, which also opens by itself on the first visit. */
export function GirlfriendAd() {
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (window.localStorage.getItem(SEEN_KEY)) return
    window.localStorage.setItem(SEEN_KEY, "1")
    setOpen(true)
  }, [])

  const close = () => setOpen(false)

  return (
    <>
      <Button onClick={() => setOpen(true)} size="sm"><Heart className="size-4" aria-hidden="true" /> Free Girlfriend</Button>
      {open && (
        <ModalDialog
          aria-label="Free Girlfriend"
          onClose={close}
          onClick={(event) => { if (event.target === event.currentTarget) close() }}
          className="fixed inset-0 m-0 flex h-dvh max-h-none w-screen max-w-none overflow-y-auto bg-background/80 p-4 text-foreground backdrop-blur-sm"
        >
          <div className="relative m-auto w-full max-w-3xl overflow-hidden rounded-2xl border border-border bg-card shadow-2xl">
            <div className="p-3"><FlipCard front={CARD_FRONT} back={CARD_BACK} /></div>
            <button type="button" aria-label="Close" onClick={close} className="absolute right-3 top-3 z-10 inline-flex size-11 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-lg hover:border-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"><X className="size-5" aria-hidden="true" /></button>
            <div className="flex flex-col gap-4 p-5 text-center md:px-8">
              <p className="text-pretty font-serif text-xl font-semibold">“You can own me as your wife~”</p>
              <p className="text-pretty">Looking for a rich sugar daddy who can afford surgeries to make me a woman. In exchange, I become his wife and gf.</p>
              <p className="text-pretty">I’d love to meet you in real life first. You’ll need to come to my country.</p>
              <Contacts />
            </div>
          </div>
        </ModalDialog>
      )}
    </>
  )
}
