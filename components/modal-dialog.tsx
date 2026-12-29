"use client"

import { useEffect, useRef, type ComponentProps } from "react"

/**
 * Full-screen modal, open for as long as it is rendered. The native dialog provides
 * the focus trap, Escape to close and focus restore; page scrolling is locked.
 */
export function ModalDialog(props: ComponentProps<"dialog">) {
  const ref = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const root = document.documentElement
    const previousOverflow = root.style.overflow
    root.style.overflow = "hidden"
    ref.current?.showModal()
    return () => { root.style.overflow = previousOverflow }
  }, [])

  return <dialog ref={ref} {...props} />
}
