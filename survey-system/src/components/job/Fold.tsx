'use client'

import { useId, useState } from 'react'
import Link from 'next/link'
import { ChevronDown } from 'lucide-react'
import { focusRing } from '@/components/today/format'

export function Fold({ title, summary, children }: { title: string; summary: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const id = useId()
  return (
    <section>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen(!open)}
          className={`flex min-h-14 w-full items-center gap-4 rounded py-3 text-left ${focusRing}`}
        >
          <span className="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
            <span className="block shrink-0 text-base font-semibold text-white sm:w-48">{title}</span>
            <span className="block truncate text-sm text-white/60">{summary}</span>
          </span>
          <ChevronDown
            aria-hidden="true"
            className={`h-4 w-4 shrink-0 text-white/60 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h2>
      <div id={id} hidden={!open} className="pb-5 sm:pl-52">
        {children}
      </div>
    </section>
  )
}

export const quietLink = `inline-flex min-h-11 items-center rounded text-sm text-white/70 underline hover:text-white ${focusRing}`

export function Links({ items }: { items: [string, string][] }) {
  return (
    <div className="flex flex-wrap gap-x-5">
      {items.map(([text, href]) =>
        href.startsWith('/api/') || href.includes('preview=1') ? (
          <a key={href} href={href} target="_blank" rel="noreferrer" className={quietLink}>{text}</a>
        ) : (
          <Link key={href} href={href} className={quietLink}>{text}</Link>
        )
      )}
    </div>
  )
}

/** Label and value pairs; empty values are left out. */
export function Facts({ rows }: { rows: [string, string | null | undefined][] }) {
  return (
    <dl className="space-y-2 text-sm">
      {rows.map(([name, value]) =>
        value ? (
          <div key={name} className="sm:flex sm:gap-4">
            <dt className="shrink-0 text-white/60 sm:w-36">{name}</dt>
            <dd className="whitespace-pre-line break-words text-white">{value}</dd>
          </div>
        ) : null
      )}
    </dl>
  )
}
