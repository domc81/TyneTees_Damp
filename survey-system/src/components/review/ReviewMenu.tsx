'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { MoreHorizontal } from 'lucide-react'
import { focusRing } from '@/components/today/format'

interface ReviewMenuProps {
  jobHref: string
  onRebuild?: () => void
  onUpdateQuote?: () => void
}

const item = `flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-white/90 hover:bg-white/10 focus:bg-white/10 ${focusRing}`

export function ReviewMenu({ jobHref, onRebuild, onUpdateQuote }: ReviewMenuProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    root.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return
    if (e.key === 'Escape') {
      setOpen(false)
      button.current?.focus()
    } else if (e.key === 'Tab') {
      setOpen(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const items = Array.from(root.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
      const at = items.indexOf(document.activeElement as HTMLElement)
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
    }
  }

  const choose = (run: () => void) => () => {
    setOpen(false)
    button.current?.focus()
    run()
  }

  return (
    <div ref={root} className="relative shrink-0" onKeyDown={onKeyDown}>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="More actions"
        title="More"
        className={`flex h-11 w-11 items-center justify-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white ${focusRing}`}
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 mt-1 w-56 rounded-xl border border-white/15 p-1.5"
          style={{ background: 'var(--tt-modal-bg)', boxShadow: 'var(--tt-modal-shadow)' }}
        >
          {onRebuild && (
            <button type="button" role="menuitem" className={item} onClick={choose(onRebuild)}>
              Rebuild report
            </button>
          )}
          {onUpdateQuote && (
            <button type="button" role="menuitem" className={item} onClick={choose(onUpdateQuote)}>
              Update quote
            </button>
          )}
          <Link href={jobHref} role="menuitem" className={item}>
            Open job
          </Link>
        </div>
      )}
    </div>
  )
}
