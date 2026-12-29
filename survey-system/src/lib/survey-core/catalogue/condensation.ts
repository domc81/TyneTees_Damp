// Condensation room findings and work items. PIV is property-level (property.ts).
// Gating mirrors mapCondensationSurvey (lib/survey-mapping.ts).

import type { CatalogueModule, WorkItem } from './types'

const items: WorkItem[] = [
  {
    id: 'condensation.mould_treatment',
    issue: 'condensation',
    iface: 'condensation',
    label: 'Mould treatment',
    help: 'Treat black mould. Applies whenever black mould is recorded.',
    scope: 'room',
    activeWhenFinding: { field: 'black_mould_present', equals: true },
    fields: [
      {
        field: 'mould_treatment_area',
        label: 'Mould treatment area',
        unit: 'm²',
        kind: 'number',
        required: true,
        unsetGuard: 0,
        derive: {
          kind: 'calculated',
          rule: 'mould_band',
          arg: 'mould_severity',
          note: 'Estimated from severity: light 3, moderate 6, severe 12',
        },
      },
    ],
  },
  {
    id: 'condensation.extraction_fans',
    issue: 'condensation',
    iface: 'condensation',
    label: 'Extract fans (active)',
    help: 'Trickle and boost humidistat fans.',
    scope: 'room',
    fields: [
      {
        field: 'trickle_boost_fan_count',
        label: 'Trickle and boost humidistat fans',
        kind: 'count',
        required: true,
        min: 1,
      },
      { field: 'electrical_pack_count', label: 'Electrical packs', kind: 'count', help: '0 = none needed.' },
      { field: 'core_hole_count_active', label: 'Core holes for fans', kind: 'count', help: '0 = none needed.' },
      { field: 'fan_grille_count', label: 'Fan grilles', kind: 'count', help: '0 = none needed.' },
    ],
  },
  {
    id: 'condensation.passive_vents',
    issue: 'condensation',
    iface: 'condensation',
    label: 'Passive vents',
    help: 'Cpass passive vents and Dryaire CVents.',
    scope: 'room',
    requireAnyField: ['cpass_passive_vent_count', 'dryaire_cvent_count'],
    fields: [
      { field: 'cpass_passive_vent_count', label: 'Cpass passive vents', kind: 'count' },
      { field: 'dryaire_cvent_count', label: 'Dryaire CVents', kind: 'count' },
      {
        field: 'cvent_core_hole_count',
        label: 'CVent core holes (new openings only)',
        kind: 'count',
        help: '0 when replacing a vent in an existing suitable opening.',
      },
      { field: 'core_hole_required', label: 'Core hole needed?', kind: 'boolean' },
      {
        field: 'core_hole_count',
        label: 'Number of core holes',
        kind: 'count',
        required: true,
        min: 1,
        showWhen: { field: 'core_hole_required', equals: true },
      },
    ],
  },
]

export const condensation: CatalogueModule = {
  items,
  findings: [
    {
      field: 'urgency',
      label: 'How urgent is the condensation?',
      kind: 'choice',
      options: [
        { value: 'green', label: 'Green — advisory' },
        { value: 'amber', label: 'Amber — recommended' },
        { value: 'red', label: 'Red — urgent' },
      ],
    },
    { field: 'condensation_on_windows', label: 'Condensation visible on internal surfaces?', kind: 'boolean' },
    { field: 'black_mould_present', label: 'Black mould present?', kind: 'boolean' },
    {
      field: 'mould_severity',
      label: 'How bad is the mould?',
      kind: 'choice',
      showWhen: { field: 'black_mould_present', equals: true },
      options: [
        { value: 'light', label: 'Light' },
        { value: 'moderate', label: 'Moderate' },
        { value: 'severe', label: 'Severe' },
      ],
    },
    { field: 'ventilation_adequate', label: 'Is ventilation adequate?', kind: 'boolean' },
    { field: 'humidity_reading', label: 'Humidity reading', unit: '% RH', kind: 'number' },
  ],
  discriminators: [
    {
      field: 'extraction_type',
      iface: 'condensation',
      options: [
        { value: 'active', itemIds: ['condensation.extraction_fans'] },
        { value: 'passive', itemIds: ['condensation.passive_vents'] },
      ],
      gateField: 'extraction_needed',
      exclusive: true,
    },
  ],
  structural: [],
}
