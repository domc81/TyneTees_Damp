'use client'

import { useLayoutEffect, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react'
import { useRouter } from 'next/navigation'
import { MIN_QUERY, readRecent, saveRecent } from '@/lib/job-search'
import { optionId, SearchPanel, viewItems, type SearchItem, type SearchView } from './SearchPanel'
import { useJobSearch } from './useJobSearch'

export function SearchDialog({ profileId, onClose }: { profileId: string; onClose: () => void }) {
  const router = useRouter()
  const inputRef = useRef<HTMLInputElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const [input, setInput] = useState('')
  const [active, setActive] = useState(0)
  const [recent] = useState(() => readRecent(profileId))
  const { query, online, retry, answer } = useJobSearch(input)

  // A layout effect so the focus still counts as part of the tap, which iOS needs to show the keyboard.
  useLayoutEffect(() => {
    const opener = document.activeElement as HTMLElement | null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    inputRef.current?.focus()
    return () => {
      document.body.style.overflow = overflow
      opener?.focus()
    }
  }, [])

  const view: SearchView =
    query.length < MIN_QUERY
      ? recent.length > 0 && query === ''
        ? { kind: 'recent', items: recent }
        : { kind: 'hint' }
      : !online
        ? { kind: 'offline' }
        : !answer
          ? { kind: 'loading' }
          : !answer.results
            ? { kind: 'failed' }
            : answer.results.length === 0
              ? { kind: 'none', query }
              : {
                  kind: 'results',
                  items: answer.results.map((r) => ({
                    id: r.enquiry_id,
                    title: r.title,
                    detail: r.detail,
                    href: r.href,
                    jobNumber: r.job_number,
                    status: r.status_label,
                  })),
                }
  const items = viewItems(view)

  const remember = ({ id, title, detail, href }: SearchItem) => saveRecent(profileId, { id, title, detail, href })

  const onOpen = (item: SearchItem, event: MouseEvent) => {
    remember(item)
    // A modified click opens another tab, so the search stays where it is.
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey) onClose()
  }

  const move = (index: number) => {
    setActive(index)
    document.getElementById(optionId(index))?.scrollIntoView({ block: 'nearest' })
  }

  const onInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || items.length === 0) return
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      move((active + step + items.length) % items.length)
    } else if (event.key === 'Enter' && items[active]) {
      event.preventDefault()
      remember(items[active])
      onClose()
      router.push(items[active].href)
    }
  }

  const onDialogKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault()
      onClose()
    } else if (event.key === 'Tab') {
      const stops = Array.from(
        panelRef.current?.querySelectorAll<HTMLElement>('input, button:not([disabled])') ?? []
      )
      const next = stops.indexOf(document.activeElement as HTMLElement) + (event.shiftKey ? -1 : 1)
      event.preventDefault()
      stops[(next + stops.length) % stops.length]?.focus()
    }
  }

  return (
    <div
      className="fixed inset-0 z-[100] flex justify-center sm:items-start sm:px-4 sm:pt-[15vh]"
      role="dialog"
      aria-modal="true"
      aria-label="Search jobs"
      onKeyDown={onDialogKeyDown}
    >
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panelRef}
        // Focusable so a click on empty space keeps Escape and Tab inside the dialog.
        tabIndex={-1}
        className="relative flex h-[100dvh] w-full flex-col overflow-hidden sm:h-auto sm:max-h-[70vh] sm:max-w-[640px] outline-none sm:rounded-2xl sm:border sm:border-white/15"
        style={{ background: 'var(--tt-modal-bg)', boxShadow: 'var(--tt-modal-shadow)' }}
      >
        <SearchPanel
          query={input}
          view={view}
          active={active}
          inputRef={inputRef}
          onQueryChange={(value) => {
            setInput(value)
            setActive(0)
          }}
          onKeyDown={onInputKeyDown}
          onActivate={setActive}
          onOpen={onOpen}
          onRetry={() => {
            retry()
            inputRef.current?.focus()
          }}
          onClose={onClose}
        />
      </div>
    </div>
  )
}
