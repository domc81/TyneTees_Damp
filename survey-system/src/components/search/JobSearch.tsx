'use client'

import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import { focusRing } from '@/components/today/format'
import { SearchDialog } from './SearchDialog'

/** The palette and its ⌘K / Ctrl K shortcut. */
export function JobSearch({ profileId, open, onOpenChange }: {
  profileId: string | undefined
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.altKey || event.shiftKey) return
      if (event.key.toLowerCase() !== 'k') return
      // Another dialog is asking for an answer; leave it alone.
      if (!open && document.querySelector('[aria-modal="true"]')) return
      event.preventDefault()
      onOpenChange(!open)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, onOpenChange])

  if (!open || !profileId) return null
  return <SearchDialog profileId={profileId} onClose={() => onOpenChange(false)} />
}

export function SearchField({ onClick }: { onClick: () => void }) {
  // Known only in the browser, so the server renders no hint.
  const [shortcut, setShortcut] = useState('')
  useEffect(() => {
    setShortcut(/Mac|iPhone|iPad/.test(navigator.platform) ? '⌘K' : 'Ctrl K')
  }, [])

  return (
    <button
      type="button"
      onClick={onClick}
      aria-keyshortcuts="Meta+K Control+K"
      className={`flex min-h-11 w-full items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 text-sm text-white/60 transition-colors hover:bg-white/10 hover:text-white motion-reduce:transition-none ${focusRing}`}
    >
      <Search className="h-4 w-4 flex-shrink-0" aria-hidden="true" />
      <span className="flex-1 text-left">Search jobs</span>
      <span className="text-xs" aria-hidden="true">{shortcut}</span>
    </button>
  )
}

export function SearchIconButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Search jobs"
      className={`flex h-11 w-11 items-center justify-center rounded-lg text-white/70 transition-colors hover:bg-white/10 hover:text-white motion-reduce:transition-none ${focusRing}`}
    >
      <Search className="h-5 w-5" aria-hidden="true" />
    </button>
  )
}
