'use client'

import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { PricingChangeLog } from '@/components/admin/PricingChangeLog'
import { PricingSmokeCheck } from '@/components/admin/PricingSmokeCheck'
import { focusRing } from '@/components/today/format'
import { useAuth } from '@/context/AuthContext'
import { updatePricingConfigBatch } from '@/lib/pricing-data'
import { updateMaterial } from '@/lib/supabase-data'
import { buildDiffRows, countChanges, EMPTY_DRAFT, notSaved, setDraft, type Draft, type PriceBookData } from '@/lib/price-book'
import { loadPriceBook } from './load'
import { PriceBookView } from './PriceBookView'
import { useLivePreview } from './useLivePreview'

const LOGGED_TABLES = ['pricing_config', 'materials_catalog']

export default function PriceBook() {
  const { isAdmin } = useAuth()
  const [data, setData] = useState<PriceBookData | null>(null)
  const [failed, setFailed] = useState(false)
  const [draft, setDraftState] = useState<Draft>(EMPTY_DRAFT)
  const [saving, setSaving] = useState(false)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const [saves, setSaves] = useState(0)
  const { preview, retry } = useLivePreview(draft, saves)

  const load = useCallback(async () => {
    setFailed(false)
    try {
      setData(await loadPriceBook())
    } catch (err) {
      console.error('Price book load failed:', err)
      setFailed(true)
    }
  }, [])
  useEffect(() => void load(), [load])

  if (!data) {
    return failed ? (
      <div className="mx-auto max-w-6xl" role="alert">
        <p className="text-white">The prices could not be loaded.</p>
        <button type="button" onClick={() => void load()} className={`btn-secondary mt-3 min-h-11 text-sm ${focusRing}`}>
          Try again
        </button>
      </div>
    ) : (
      <div className="mx-auto max-w-6xl space-y-4" aria-label="Loading prices">
        {['h-8 w-40', 'h-20 w-72', 'h-12', 'h-12', 'h-12'].map((size, i) => (
          <div key={i} className={`animate-pulse rounded bg-white/5 motion-reduce:animate-none ${size}`} />
        ))}
      </div>
    )
  }

  const save = async () => {
    setSaving(true)
    setProblem(null)
    try {
      const config = Object.entries(draft.config).map(([config_key, config_value]) => ({ config_key, config_value }))
      if (config.length) await updatePricingConfigBatch(config)
      await Promise.all(Object.entries(draft.materials).map(([id, unit_cost]) => updateMaterial(id, { unit_cost })))

      const fresh = await loadPriceBook()
      const left = notSaved(draft, fresh)
      const saved = countChanges(draft) - countChanges(left)
      if (countChanges(left) > 0) {
        const names = buildDiffRows(fresh, left).map((r) => r.label)
        setProblem(`These did not save: ${names.join(', ')}. Only an admin can change prices.`)
        toast.error('Not everything saved')
      } else {
        toast.success('Prices saved')
      }
      setData(fresh)
      setDraftState(left)
      if (saved > 0) setSaves((n) => n + 1)
    } catch (err) {
      console.error('Price save failed:', err)
      setProblem('We could not check whether your changes saved. Reload the page before trying again.')
    } finally {
      setSaving(false)
      setConfirmOpen(false)
    }
  }

  return (
    <PriceBookView
      data={data}
      draft={draft}
      isAdmin={isAdmin}
      preview={preview}
      saving={saving}
      confirmOpen={confirmOpen}
      problem={problem}
      onConfig={(key, value) => setDraftState((d) => setDraft(d, 'config', key, value, data.config[key]))}
      onMaterial={(id, price) =>
        setDraftState((d) => setDraft(d, 'materials', id, price, data.materials.find((m) => m.id === id)!.unit_cost))
      }
      onDiscard={() => {
        setDraftState(EMPTY_DRAFT)
        setProblem(null)
      }}
      onReview={() => setConfirmOpen(true)}
      onConfirm={() => void save()}
      onCancel={() => setConfirmOpen(false)}
      onRetryPreview={retry}
      recent={
        isAdmin && (
          <details className="border-t border-white/10">
            <summary className={`flex min-h-11 cursor-pointer items-center rounded text-sm text-white/70 ${focusRing}`}>
              Recent price changes
            </summary>
            <div className="space-y-4 pt-2">
              <PricingSmokeCheck runToken={saves} />
              <PricingChangeLog tables={LOGGED_TABLES} />
            </div>
          </details>
        )
      }
    />
  )
}
