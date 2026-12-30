'use client'

import { useState } from 'react'
import { plural, focusRing } from '@/components/today/format'
import { isUsed, packWording, type Draft, type Material, type PriceBookData } from '@/lib/price-book'
import { PriceInput } from './PriceInput'

interface MaterialListProps {
  data: PriceBookData
  draft: Draft
  editable: boolean
  onChange: (id: string, price: number) => void
}

export function MaterialList({ data, draft, editable, onChange }: MaterialListProps) {
  const [search, setSearch] = useState('')
  const term = search.trim().toLowerCase()
  const matches = data.materials.filter((m) =>
    [m.name, m.supplier, m.category].some((v) => v?.toLowerCase().includes(term))
  )
  const used = matches.filter((m) => isUsed(m, data.used))
  const unused = matches.filter((m) => !isUsed(m, data.used))
  const categories = Array.from(new Set(used.map((m) => m.category)))

  const rows = (materials: Material[]) => (
    <ul className="divide-y divide-white/10">
      {materials.map((m) => (
        <li key={m.id} className="flex items-center justify-between gap-3 py-3">
          <div className="min-w-0">
            <p className="break-words text-sm text-white">{m.name}</p>
            <p className="mt-0.5 text-sm text-white/60">
              {['Price per ' + packWording(m), m.supplier, m.is_active ? null : 'Switched off'].filter(Boolean).join(' · ')}
            </p>
          </div>
          <div className="shrink-0">
            <PriceInput
              label={`${m.name}, price per ${packWording(m)}`}
              kind="money"
              value={draft.materials[m.id] ?? m.unit_cost}
              saved={m.unit_cost}
              min={0}
              max={100000}
              editable={editable}
              onChange={(price) => onChange(m.id, price)}
            />
          </div>
        </li>
      ))}
    </ul>
  )

  const total = data.materials.filter((m) => isUsed(m, data.used)).length

  return (
    <section aria-labelledby="materials-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="materials-title" className="text-lg font-semibold tracking-tight text-white">
            Materials
          </h2>
          <p className="text-sm text-white/60">
            {total} {plural(total, 'material is', 'materials are')} used in quote prices
          </p>
        </div>
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search materials"
          aria-label="Search materials"
          className="input-field min-h-11 sm:!w-64"
        />
      </div>

      {categories.map((category) => (
        <div key={category} className="mt-6">
          <h3 className="border-b border-white/10 pb-2 text-sm font-semibold text-white/70">{category}</h3>
          {rows(used.filter((m) => m.category === category))}
        </div>
      ))}
      {matches.length === 0 && <p className="mt-4 text-sm text-white/70">No material matches that search.</p>}

      {unused.length > 0 && (
        <details className="mt-6 border-t border-white/10">
          <summary className={`flex min-h-11 cursor-pointer items-center rounded text-sm text-white/70 ${focusRing}`}>
            Not used in quote prices ({unused.length})
          </summary>
          <p className="pb-2 text-sm text-white/60">Changing these does not change a quote.</p>
          {rows(unused)}
        </details>
      )}
    </section>
  )
}
