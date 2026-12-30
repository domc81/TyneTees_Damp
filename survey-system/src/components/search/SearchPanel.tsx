import type { KeyboardEvent, MouseEvent, Ref } from 'react'
import Link from 'next/link'
import { Search } from 'lucide-react'
import { highlight, MAX_QUERY, type RecentJob } from '@/lib/job-search'
import { focusRing } from '@/components/today/format'

export interface SearchItem extends RecentJob {
  jobNumber?: string
  status?: string
}

export type SearchView =
  | { kind: 'hint' }
  | { kind: 'recent'; items: SearchItem[] }
  | { kind: 'loading' }
  | { kind: 'results'; items: SearchItem[] }
  | { kind: 'none'; query: string }
  | { kind: 'failed' }
  | { kind: 'offline' }

export const viewItems = (view: SearchView): SearchItem[] =>
  view.kind === 'results' || view.kind === 'recent' ? view.items : []

export const optionId = (index: number) => `job-search-option-${index}`

interface Props {
  query: string
  view: SearchView
  active: number
  inputRef?: Ref<HTMLInputElement>
  onQueryChange: (query: string) => void
  onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void
  onActivate: (index: number) => void
  onOpen: (item: SearchItem, event: MouseEvent) => void
  onRetry: () => void
  onClose: () => void
}

export function SearchPanel({ query, view, active, inputRef, onQueryChange, onKeyDown, onActivate, onOpen, onRetry, onClose }: Props) {
  const items = viewItems(view)
  const typed = view.kind === 'results' ? query : ''

  return (
    <>
      <div className="flex items-center gap-3 border-b border-white/10 focus-within:border-brand-400 pl-4 pr-2 sm:pl-5">
        <Search className="h-5 w-5 flex-shrink-0 text-white/60" aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-label="Search jobs"
          aria-expanded={items.length > 0}
          aria-controls="job-search-list"
          aria-activedescendant={items[active] ? optionId(active) : undefined}
          aria-autocomplete="list"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
          maxLength={MAX_QUERY}
          placeholder="Search jobs"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          onKeyDown={onKeyDown}
          className="h-16 min-w-0 flex-1 border-0 bg-transparent text-base text-white placeholder-white/60 focus-visible:!outline-none sm:text-lg"
        />
        <button
          type="button"
          onClick={onClose}
          className={`min-h-11 min-w-11 flex-shrink-0 rounded-lg px-3 text-sm text-white/70 hover:bg-white/5 hover:text-white ${focusRing}`}
        >
          Close
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[env(safe-area-inset-bottom)]">
        {view.kind === 'recent' && <p className="px-4 pt-4 pb-1 text-sm text-white/60 sm:px-5">Recently opened</p>}
        <ul id="job-search-list" role="listbox" aria-label="Jobs" className="divide-y divide-white/10">
          {items.map((item, index) => (
            <li key={item.id} role="presentation">
              <Link
                id={optionId(index)}
                href={item.href}
                prefetch={false}
                role="option"
                aria-selected={index === active}
                tabIndex={-1}
                onMouseMove={() => onActivate(index)}
                onClick={(event) => onOpen(item, event)}
                className={`flex min-h-16 items-center gap-4 px-4 py-3 sm:px-5 ${index === active ? 'bg-white/10' : ''}`}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold text-white">
                    <Marked text={item.title} query={typed} />
                  </span>
                  <span className="block text-sm text-white/60 break-words">
                    <Marked text={item.detail} query={typed} />
                    {item.jobNumber && (
                      <span className="block tabular-nums">
                        <Marked text={item.jobNumber} query={typed} />
                      </span>
                    )}
                  </span>
                </span>
                {item.status && <span className="flex-shrink-0 text-sm text-white/70">{item.status}</span>}
              </Link>
            </li>
          ))}
        </ul>
        <div role="status">
          <Message view={view} onRetry={onRetry} />
        </div>
      </div>
    </>
  )
}

function Marked({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlight(text, query).map((run, i) =>
        run.match ? <span key={i} className="font-bold text-white">{run.text}</span> : run.text
      )}
    </>
  )
}

function Message({ view, onRetry }: { view: SearchView; onRetry: () => void }) {
  const line = 'px-4 py-5 text-sm text-white/70 break-words sm:px-5'
  switch (view.kind) {
    case 'hint':
      return <p className={line}>Name, address, postcode or job number</p>
    case 'none':
      return <p className={line}>No jobs match &quot;{view.query}&quot;.</p>
    case 'offline':
      return <p className={line}>Search needs a connection.</p>
    case 'failed':
      return (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-5">
          <p className="text-sm text-white/70">Search did not work.</p>
          <button type="button" onClick={onRetry} className={`btn-secondary min-h-11 text-sm ${focusRing}`}>
            Try again
          </button>
        </div>
      )
    case 'loading':
      return (
        <div className="divide-y divide-white/10">
          <span className="sr-only">Searching</span>
          {[0, 1, 2].map((row) => (
            <div key={row} className="space-y-2 px-4 py-4 sm:px-5" aria-hidden="true">
              <div className="h-4 w-40 rounded bg-white/10 motion-safe:animate-pulse" />
              <div className="h-3 w-64 max-w-full rounded bg-white/5 motion-safe:animate-pulse" />
            </div>
          ))}
        </div>
      )
    default:
      return null
  }
}
