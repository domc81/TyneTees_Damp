// Price book rules: labels, display/storage conversions, which materials quotes use, draft and diff. Pure.

import type { DiffRow } from '@/components/admin/PricingSaveConfirm'

export type FieldKind = 'money' | 'percent' | 'wastage'

export interface ConfigField {
  key: string
  label: string
  kind: FieldKind
  group: 'rate' | 'fee'
  /** Bounds in display space, matching All rates */
  min: number
  max: number
}

export const LABOUR_RATE: ConfigField = { key: 'hourly_labour_rate', label: 'Hourly labour rate', kind: 'money', group: 'rate', min: 5, max: 200 }

export const CONFIG_FIELDS: ConfigField[] = [
  LABOUR_RATE,
  { key: 'default_labour_markup', label: 'Labour markup', kind: 'percent', group: 'rate', min: 0, max: 500 },
  { key: 'default_material_markup', label: 'Material markup', kind: 'percent', group: 'rate', min: 0, max: 500 },
  { key: 'default_wastage_factor', label: 'Wastage allowance', kind: 'wastage', group: 'rate', min: 0, max: 100 },
  { key: 'vehicle_cost_per_mile', label: 'Vehicle cost per mile', kind: 'money', group: 'rate', min: 0, max: 5 },
  { key: 'skip_hire_8yd_cost', label: 'Skip hire, 8 yard', kind: 'money', group: 'rate', min: 0, max: 2000 },
  { key: 'vat_rate', label: 'VAT', kind: 'percent', group: 'rate', min: 0, max: 100 },
  { key: 'survey_fee_amount', label: 'Survey fee', kind: 'money', group: 'fee', min: 0, max: 1000 },
  { key: 'damp_deposit_pct', label: 'Damp deposit', kind: 'percent', group: 'fee', min: 0, max: 100 },
  { key: 'condensation_deposit_pct', label: 'Condensation deposit', kind: 'percent', group: 'fee', min: 0, max: 100 },
  { key: 'timber_deposit_pct', label: 'Timber deposit', kind: 'percent', group: 'fee', min: 0, max: 100 },
  { key: 'woodworm_deposit_pct', label: 'Woodworm deposit', kind: 'percent', group: 'fee', min: 0, max: 100 },
]

// pricing_config and unit_cost are numeric(_, 4); rounding to that keeps every conversion reversible.
const round4 = (n: number) => Math.round(n * 10000) / 10000

export function toDisplay(kind: FieldKind, stored: number): number {
  if (kind === 'percent') return Math.round(stored * 1000000) / 10000
  if (kind === 'wastage') return Math.round((stored - 1) * 1000000) / 10000
  return stored
}

export function toStored(kind: FieldKind, shown: number): number {
  if (kind === 'percent') return round4(shown / 100)
  if (kind === 'wastage') return round4(1 + shown / 100)
  return round4(shown)
}

export const formatPrice = (n: number) =>
  `£${n.toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`

export const formatValue = (kind: FieldKind, stored: number) =>
  kind === 'money' ? formatPrice(stored) : `${toDisplay(kind, stored)}%`

export interface Material {
  id: string
  name: string
  supplier: string | null
  unit_cost: number
  unit: string
  unit_size: string | null
  category: string
  product_key: string | null
  is_active: boolean
}

export interface TemplateRef {
  cost_formula: string
  base_unit_cost: number | string | null
  formula_params: { product_key?: string; components?: Array<{ product_key?: string }> } | null
  is_active: boolean | null
}

/** Product keys a live costing line takes its price from, mirroring the pricing engine. */
export function usedProductKeys(templates: TemplateRef[]): Set<string> {
  const used = new Set<string>()
  const add = (key?: string) => key && used.add(key)
  for (const t of templates) {
    if (t.is_active === false) continue
    const key = t.formula_params?.product_key
    if (t.cost_formula === 'dpc_injection') {
      add('wykamol_ultracure_dpc_cream')
      add('drill_plugs_12mm')
    } else if (t.cost_formula === 'compound_material') {
      t.formula_params?.components?.forEach((c) => add(c.product_key))
    } else if (t.cost_formula === 'ceiling_coverage' || t.cost_formula === 'whole_pack') {
      add(key)
    } else if ((t.cost_formula === 'standard' || t.cost_formula === 'fixed_price') && t.base_unit_cost == null) {
      add(key)
    }
  }
  return used
}

export interface PriceBookData {
  config: Record<string, number>
  materials: Material[]
  used: Set<string>
}

/** A switched off material is left out of costing, so it never counts as used. */
export const isUsed = (m: Material, used: Set<string>) => m.is_active && !!m.product_key && used.has(m.product_key)

/** Follows "Price per"; some stored units already start with "Per". */
export const packWording = (m: Material) => (m.unit_size || m.unit).replace(/^per\s+/i, '')

/** Only changed values, in storage space. */
export interface Draft {
  config: Record<string, number>
  materials: Record<string, number>
}

export const EMPTY_DRAFT: Draft = { config: {}, materials: {} }

export function setDraft(draft: Draft, kind: keyof Draft, id: string, value: number, current: number): Draft {
  const next = { ...draft[kind] }
  if (value === current) delete next[id]
  else next[id] = value
  return { ...draft, [kind]: next }
}

export const countChanges = (draft: Draft) => Object.keys(draft.config).length + Object.keys(draft.materials).length

function diffRow(label: string, oldStored: number, newStored: number, format: (n: number) => string, sublabel?: string): DiffRow {
  const deltaPct = oldStored !== 0 ? ((newStored - oldStored) / Math.abs(oldStored)) * 100 : null
  const danger = newStored === 0
  const warn = deltaPct !== null && Math.abs(deltaPct) > 50
  return {
    label,
    sublabel,
    oldValue: format(oldStored),
    newValue: format(newStored),
    deltaPct,
    warn,
    danger,
    note: danger ? 'This sets it to zero.' : warn ? 'Large move. Check this is what you meant.' : undefined,
  }
}

export function buildDiffRows(data: PriceBookData, draft: Draft): DiffRow[] {
  const config = CONFIG_FIELDS.filter((f) => f.key in draft.config).map((f) =>
    diffRow(f.label, data.config[f.key] ?? 0, draft.config[f.key], (n) => formatValue(f.kind, n))
  )
  const materials = data.materials
    .filter((m) => m.id in draft.materials)
    .map((m) => diffRow(m.name, m.unit_cost, draft.materials[m.id], formatPrice, `Price per ${packWording(m)}`))
  return [...config, ...materials]
}

/** Changes that are not in the re-read data. A refused update under RLS reports no error. */
export function notSaved(draft: Draft, fresh: PriceBookData): Draft {
  const costs = new Map(fresh.materials.map((m) => [m.id, m.unit_cost]))
  return {
    config: Object.fromEntries(Object.entries(draft.config).filter(([k, v]) => fresh.config[k] !== v)),
    materials: Object.fromEntries(Object.entries(draft.materials).filter(([id, v]) => costs.get(id) !== v)),
  }
}

export interface Price {
  ex: number
  inc: number
}

export interface PreviewJob {
  id: string
  name: string
  today: Price
  next: Price
  diff: Price
  /** next before VAT less the last accepted baseline; null when there is none */
  baselineDiff: number | null
}
