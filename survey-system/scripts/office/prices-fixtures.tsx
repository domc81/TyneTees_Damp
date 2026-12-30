// Fixture props for the Price book view, shared by the harness and the render script.
import * as React from 'react'
import { usedProductKeys, type Draft, type PriceBookData } from '../../src/lib/price-book'
import type { PriceBookViewProps } from '../../src/components/prices/PriceBookView'

// tsx compiles the app's JSX with the classic runtime, which looks for a global React.
;(globalThis as { React?: typeof React }).React = React

const material = (id: string, name: string, category: string, unit_cost: number, pack: string, product_key: string) => ({
  id, name, category, unit_cost, unit: pack, unit_size: pack, product_key, supplier: 'Preservation Shop', is_active: true,
})

export const data: PriceBookData = {
  config: {
    hourly_labour_rate: 30.63, default_labour_markup: 1, default_material_markup: 0.3, default_wastage_factor: 1.1,
    vehicle_cost_per_mile: 0.5, skip_hire_8yd_cost: 270, vat_rate: 0.2, survey_fee_amount: 150,
    damp_deposit_pct: 0.3, condensation_deposit_pct: 0.5, timber_deposit_pct: 0.3, woodworm_deposit_pct: 0.3,
  },
  materials: [
    material('m1', 'Drill Plugs 12mm Grey or Black (pack of 100)', 'DPC', 4.29, '100 plugs', 'drill_plugs_12mm'),
    material('m2', 'Wykamol Ultracure Damp Proofing Cream', 'DPC', 13.93, '1ltr Cartridge', 'wykamol_ultracure_dpc_cream'),
    material('m3', 'Wykamol CM3 Mesh Cavity Drain Membrane - 2mtr', 'Wall Membrane', 22.085, 'Roll (2m × 5m)', 'cm3_membrane_2m'),
    material('m4', 'Plastering Stop Bead - 3m length', 'Plastering', 1, 'Each', 'stop_bead'),
  ],
  used: usedProductKeys([
    { cost_formula: 'dpc_injection', base_unit_cost: 1, formula_params: {}, is_active: true },
    { cost_formula: 'ceiling_coverage', base_unit_cost: 1, formula_params: { product_key: 'cm3_membrane_2m' }, is_active: true },
  ]),
}

export const draft: Draft = { config: { hourly_labour_rate: 33.69 }, materials: { m2: 14.93 } }

const job = (id: string, name: string, ex: number, up: number) => ({
  id, name,
  today: { ex, inc: ex * 1.2 },
  next: { ex: ex + up, inc: (ex + up) * 1.2 },
  diff: { ex: up, inc: up * 1.2 },
  baselineDiff: up,
})

export const props = (patch: Partial<PriceBookViewProps> = {}): PriceBookViewProps => ({
  data,
  draft,
  isAdmin: true,
  preview: {
    status: 'ready',
    jobs: [
      job('a', 'Damp proofing job', 12480.55, 412.3),
      job('b', 'Condensation job', 3120, 96.4),
      job('c', 'Timber job', 9875.2, 301.15),
      job('d', 'Woodworm job', 2210.4, 0),
      job('e', 'Damp course and floor resin, 20 miles away', 4650.75, 188.9),
    ],
  },
  saving: false,
  confirmOpen: false,
  problem: null,
  onConfig: () => {},
  onMaterial: () => {},
  onDiscard: () => {},
  onReview: () => {},
  onConfirm: () => {},
  onCancel: () => {},
  onRetryPreview: () => {},
  ...patch,
})
