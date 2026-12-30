'use client'

import { useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { focusRing } from '@/components/today/format'
import type { ReviewData, ReviewPriceSection } from '@/lib/job-review'
import { gbp } from './format'
import type { PriceChange } from './useReview'

const MIN = -5
const MAX = 50

const id = (s: ReviewPriceSection) => `${s.survey_type}:${s.section_key}`

const step = `flex h-11 w-11 items-center justify-center rounded-xl border border-white/15 text-white hover:bg-white/10 disabled:opacity-40 ${focusRing}`

interface EditorProps {
  section: ReviewPriceSection
  busy: boolean
  onSave: (change: PriceChange) => void
  onCancel: () => void
}

function Editor({ section, busy, onSave, onCancel }: EditorProps) {
  const [text, setText] = useState(String(section.adjustment_pct))
  const [included, setIncluded] = useState(section.is_included)
  const pct = Number(text)
  const valid = text.trim() !== '' && Number.isFinite(pct) && pct >= MIN && pct <= MAX
  const result = (section.total / (1 + section.adjustment_pct / 100)) * (1 + (valid ? pct : section.adjustment_pct) / 100)
  const nudge = (by: number) => setText(String(Math.min(MAX, Math.max(MIN, (valid ? pct : section.adjustment_pct) + by))))

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (!valid) return
        onSave({
          section_key: section.section_key,
          survey_type: section.survey_type,
          adjustment_pct: pct,
          ...(section.is_optional ? { is_included: included } : {}),
        })
      }}
      onKeyDown={(e) => e.key === 'Escape' && onCancel()}
      className="space-y-3 pb-4 pt-1"
    >
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => nudge(-1)} disabled={valid && pct <= MIN} aria-label="Lower by 1 percent" className={step}>
          <Minus className="h-4 w-4" />
        </button>
        <label className="flex items-center gap-1 text-white">
          <span className="sr-only">Adjustment to {section.name}, percent</span>
          <input
            autoFocus
            inputMode="text"
            value={text}
            onChange={(e) => /^-?\d{0,2}(\.\d{0,2})?$/.test(e.target.value) && setText(e.target.value)}
            className={`h-11 w-20 rounded-xl border border-white/15 bg-white/5 text-center tabular-nums text-white ${focusRing}`}
          />
          %
        </label>
        <button type="button" onClick={() => nudge(1)} disabled={valid && pct >= MAX} aria-label="Raise by 1 percent" className={step}>
          <Plus className="h-4 w-4" />
        </button>
        <span className="ml-2 text-lg font-semibold tabular-nums text-white">{gbp(result)}</span>
      </div>
      {!valid && <p className="text-sm text-amber-300">Enter a number from -5 to 50.</p>}
      {section.is_optional && (
        <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm text-white/90">
          <input type="checkbox" role="switch" checked={included} onChange={(e) => setIncluded(e.target.checked)} className="h-5 w-5 accent-brand-500" />
          Include in the quote
        </label>
      )}
      <div className="flex gap-2">
        <button type="submit" disabled={!valid || busy} className={`btn-secondary min-h-11 px-4 py-2 text-sm ${focusRing}`}>
          {busy ? 'Saving…' : 'Save'}
        </button>
        <button type="button" onClick={onCancel} className={`btn-ghost min-h-11 text-sm ${focusRing}`}>
          Cancel
        </button>
      </div>
    </form>
  )
}

interface PriceDriversProps {
  price: NonNullable<ReviewData['price']>
  busy: boolean
  onSave: (change: PriceChange) => Promise<boolean>
}

export function PriceDrivers({ price, busy, onSave }: PriceDriversProps) {
  const [open, setOpen] = useState<string | null>(null)
  const sections = [...price.sections].sort((a, b) => b.total - a.total)

  return (
    <section aria-labelledby="drivers-title" className="mt-8">
      <h2 id="drivers-title" className="text-lg font-semibold text-white">What drove the price</h2>
      <p className="text-sm text-white/60">Before VAT</p>
      <ul className="mt-2 xl:grid xl:grid-cols-2 xl:items-start xl:gap-x-10">
        {sections.map((section) => (
          <li key={id(section)} className="border-b border-white/10">
            <div className="flex items-center gap-3 py-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 text-sm text-white/90">
                    {section.name}
                    {section.is_optional && (
                      <span className="text-white/60">{section.is_included ? ' · optional' : ' · optional, left out'}</span>
                    )}
                  </span>
                  <span className={`text-base font-semibold tabular-nums ${section.is_included ? 'text-white' : 'text-white/60'}`}>
                    {gbp(section.total)}
                  </span>
                </div>
                <div aria-hidden="true" className="mt-1 h-1 rounded-full bg-white/5">
                  <div className="h-full rounded-full bg-white/40" style={{ width: `${Math.min(100, section.share * 100)}%` }} />
                </div>
              </div>
              <button
                type="button"
                aria-expanded={open === id(section)}
                aria-label={`Adjust ${section.name}`}
                onClick={() => setOpen(open === id(section) ? null : id(section))}
                className={`btn-ghost min-h-11 px-3 text-sm ${focusRing}`}
              >
                Adjust
              </button>
            </div>
            {open === id(section) && (
              <Editor
                section={section}
                busy={busy}
                onCancel={() => setOpen(null)}
                onSave={async (change) => {
                  if (await onSave(change)) setOpen(null)
                }}
              />
            )}
          </li>
        ))}
        <li className="flex items-baseline justify-between gap-3 py-3">
          <span className="text-sm text-white/70">Travel and overheads</span>
          <span className="text-base font-semibold tabular-nums text-white">{gbp(price.overheads)}</span>
        </li>
      </ul>
    </section>
  )
}
