import type { ReactNode } from 'react'
import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'
import { PricingSaveConfirm } from '@/components/admin/PricingSaveConfirm'
import { focusRing, plural } from '@/components/today/format'
import {
  buildDiffRows,
  CONFIG_FIELDS,
  countChanges,
  formatPrice,
  LABOUR_RATE,
  type ConfigField,
  type Draft,
  type PriceBookData,
} from '@/lib/price-book'
import { MaterialList } from './MaterialList'
import { PreviewPanel } from './PreviewPanel'
import { PriceInput } from './PriceInput'
import type { Preview } from './useLivePreview'

export interface PriceBookViewProps {
  data: PriceBookData
  draft: Draft
  isAdmin: boolean
  preview: Preview
  saving: boolean
  confirmOpen: boolean
  problem: string | null
  onConfig: (key: string, stored: number) => void
  onMaterial: (id: string, price: number) => void
  onDiscard: () => void
  onReview: () => void
  onConfirm: () => void
  onCancel: () => void
  onRetryPreview: () => void
  recent?: ReactNode
}

export function PriceBookView(props: PriceBookViewProps) {
  const { data, draft, isAdmin, saving } = props
  const changes = countChanges(draft)
  const labour = draft.config[LABOUR_RATE.key] ?? data.config[LABOUR_RATE.key] ?? 0

  const input = (field: ConfigField) => (
    <PriceInput
      label={field.label}
      kind={field.kind}
      value={draft.config[field.key] ?? data.config[field.key] ?? 0}
      saved={data.config[field.key] ?? 0}
      min={field.min}
      max={field.max}
      editable={isAdmin}
      onChange={(stored) => props.onConfig(field.key, stored)}
    />
  )
  const list = (fields: ConfigField[]) => (
    <ul className="divide-y divide-white/10">
      {fields.map((field) => (
        <li key={field.key} className="flex min-h-14 items-center justify-between gap-3 py-2">
          <span className="text-sm text-white">{field.label}</span>
          {input(field)}
        </li>
      ))}
    </ul>
  )
  const present = CONFIG_FIELDS.filter((f) => f.key in data.config && f !== LABOUR_RATE)

  return (
    <div className="mx-auto max-w-6xl">
      <Link href="/admin" className={`inline-flex min-h-11 items-center gap-2 rounded text-sm text-white/70 hover:text-white ${focusRing}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Admin
      </Link>
      <h1 className="text-2xl font-semibold tracking-tight text-white">Price book</h1>
      <p className="mt-1 text-sm text-white/70">
        {isAdmin ? 'New prices apply to quotes worked out from now on.' : 'Only an admin can change prices.'}
      </p>

      <div className="mt-6 grid gap-x-10 gap-y-10 lg:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-label="Rates" className="min-w-0 lg:col-start-1 lg:row-start-1">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-white/10 pb-5">
            <p className="text-white">
              <span className="text-6xl font-semibold tabular-nums tracking-tighter">{formatPrice(labour)}</span>
              <span className="ml-2 text-xl font-medium">an hour</span>
              <span className="block text-sm text-white/70">{LABOUR_RATE.label}</span>
            </p>
            {isAdmin && input(LABOUR_RATE)}
          </div>
          {list(present.filter((f) => f.group === 'rate'))}

          <h2 className="mt-8 text-lg font-semibold tracking-tight text-white">Survey fee and deposits</h2>
          <p className="text-sm text-white/60">These do not change the price of a job.</p>
          <div className="mt-2">{list(present.filter((f) => f.group === 'fee'))}</div>
        </section>

        <div className="min-w-0 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <div className="lg:sticky lg:top-4">
            <PreviewPanel preview={props.preview} changed={changes > 0} editable={isAdmin} onRetry={props.onRetryPreview} />
          </div>
        </div>

        <div className="min-w-0 space-y-8 lg:col-start-1 lg:row-start-2">
          <MaterialList data={data} draft={draft} editable={isAdmin} onChange={props.onMaterial} />
          {props.recent}
        </div>
      </div>

      {props.problem && (
        <p role="alert" className="mt-6 text-sm text-amber-300">
          {props.problem}
        </p>
      )}

      {isAdmin && changes > 0 && (
        <div
          className="sticky bottom-0 z-20 -mx-4 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 px-4 py-3"
          style={{ background: 'var(--background-secondary)' }}
        >
          <p className="text-base font-medium text-white">
            {changes} {plural(changes, 'change', 'changes')}
          </p>
          <div className="flex items-center gap-3">
            <button type="button" onClick={props.onDiscard} disabled={saving} className={`btn-secondary min-h-11 text-sm ${focusRing}`}>
              Discard
            </button>
            <button type="button" onClick={props.onReview} disabled={saving} className={`btn-primary min-h-11 text-sm ${focusRing}`}>
              Review changes
            </button>
          </div>
        </div>
      )}

      {isAdmin && (
        <PricingSaveConfirm
          open={props.confirmOpen}
          title="Check your price changes"
          intro="These apply to every quote worked out after you save."
          rows={buildDiffRows(data, draft)}
          busy={saving}
          confirmLabel="Save prices"
          onConfirm={props.onConfirm}
          onCancel={props.onCancel}
        />
      )}
    </div>
  )
}
