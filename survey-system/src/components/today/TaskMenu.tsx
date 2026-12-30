'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { MoreHorizontal } from 'lucide-react'
import type { SnoozeChoice } from '@/lib/today-rules'
import type { ActionSpec } from './actions'
import { focusRing } from './format'

interface TaskMenuProps {
  name: string
  actions: ActionSpec[]
  onAction: (action: ActionSpec) => void
  onSnooze: (until: SnoozeChoice) => void
  onDismiss: () => void
}

const SNOOZES: [SnoozeChoice, string][] = [
  ['tomorrow', 'Snooze until tomorrow'],
  ['three_days', 'Snooze for 3 days'],
  ['next_week', 'Snooze until next week'],
]

const item = `flex min-h-11 w-full items-center rounded-lg px-3 text-left text-sm text-white/90 hover:bg-white/10 focus:bg-white/10 ${focusRing}`

export function TaskMenu({ name, actions, onAction, onSnooze, onDismiss }: TaskMenuProps) {
  const [open, setOpen] = useState(false)
  const [upwards, setUpwards] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])

  const toggle = () => {
    const rect = button.current?.getBoundingClientRect()
    const height = (actions.length + SNOOZES.length + 1) * 44 + 32
    setUpwards(!!rect && window.innerHeight - rect.bottom < height && rect.top > height)
    setOpen((v) => !v)
  }

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return
    if (e.key === 'Escape') {
      setOpen(false)
      button.current?.focus()
    } else if (e.key === 'Tab') {
      setOpen(false)
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])
      const step = e.key === 'ArrowDown' ? 1 : -1
      const at = items.indexOf(document.activeElement as HTMLElement)
      items[(at + step + items.length) % items.length]?.focus()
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
        onClick={toggle}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={`More actions for ${name}`}
        title="More"
        className={`flex h-11 w-11 items-center justify-center rounded-xl text-white/70 hover:bg-white/10 hover:text-white ${focusRing}`}
      >
        <MoreHorizontal className="h-5 w-5" />
      </button>
      {open && (
        <div
          ref={menu}
          role="menu"
          className={`absolute right-0 z-20 w-64 rounded-xl border border-white/15 p-1.5 ${
            upwards ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
          style={{ background: 'var(--tt-modal-bg)', boxShadow: 'var(--tt-modal-shadow)' }}
        >
          {actions.map((a) =>
            a.kind === 'link' ? (
              <Link key={a.label} href={a.href} role="menuitem" className={item} onClick={() => setOpen(false)}>
                {a.label}
              </Link>
            ) : a.kind === 'call' ? (
              <a key={a.label} href={a.href} role="menuitem" className={item} onClick={() => setOpen(false)}>
                {a.label}
              </a>
            ) : (
              <button key={a.label} type="button" role="menuitem" className={item} onClick={choose(() => onAction(a))}>
                {a.label}
              </button>
            )
          )}
          {actions.length > 0 && <div role="separator" className="my-1 border-t border-white/10" />}
          {SNOOZES.map(([until, label]) => (
            <button key={until} type="button" role="menuitem" className={item} onClick={choose(() => onSnooze(until))}>
              {label}
            </button>
          ))}
          <button type="button" role="menuitem" className={item} onClick={choose(onDismiss)}>
            Not needed
          </button>
        </div>
      )}
    </div>
  )
}
