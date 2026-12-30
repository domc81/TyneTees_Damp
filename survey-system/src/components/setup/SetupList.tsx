'use client'

import Link from 'next/link'
import { ArrowLeft, Check, ChevronRight, Circle } from 'lucide-react'
import { focusRing } from '@/components/today/format'
import { useSetup } from './useSetup'

export default function SetupList() {
  const { items, failed, reload } = useSetup()
  const done = items?.filter((i) => i.done).length ?? 0

  return (
    <div className="mx-auto max-w-2xl">
      <Link href="/admin" className={`inline-flex min-h-11 items-center gap-2 rounded text-sm text-white/70 hover:text-white ${focusRing}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Admin
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight text-white">Setup</h1>

      {failed ? (
        <div role="alert" className="mt-4">
          <p className="text-white">The checklist could not be loaded.</p>
          <button type="button" onClick={() => void reload()} className={`btn-secondary mt-3 min-h-11 text-sm ${focusRing}`}>
            Try again
          </button>
        </div>
      ) : !items ? (
        <div className="mt-4 space-y-4" aria-label="Loading checklist">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded bg-white/5 motion-reduce:animate-none" />
          ))}
        </div>
      ) : (
        <>
          <p className="mt-3 text-white">
            <span className="text-6xl font-semibold tabular-nums tracking-tighter">{done}</span>{' '}
            <span className="text-2xl font-medium tracking-tight">of {items.length} done</span>
          </p>
          <ul className="mt-6 divide-y divide-white/10 border-y border-white/10">
            {items.map((item) => (
              <li key={item.id}>
                <Link href={item.href} className={`flex min-h-16 items-center gap-4 rounded py-3 hover:bg-white/5 ${focusRing}`}>
                  {item.done ? (
                    <Check className="h-5 w-5 shrink-0 text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Circle className="h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
                  )}
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-medium text-white">
                      {item.label}
                      <span className="sr-only">, {item.done ? 'done' : 'not done'}</span>
                    </span>
                    <span className="block text-sm text-white/70">{item.detail}</span>
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-white/60" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
