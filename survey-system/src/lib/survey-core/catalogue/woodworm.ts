// Woodworm findings and work items. Gating and fallbacks mirror mapWoodwormSurvey
// (lib/survey-mapping.ts).

import { JOIST_SIZES } from './timber'
import type { CatalogueModule, DeriveRule, FindingField, WorkItem } from './types'

const roomFloor: DeriveRule = { kind: 'suggested', rule: 'floor_area', note: 'Room length × width' }
const wallAreas: DeriveRule = { kind: 'suggested', rule: 'sum_wall_areas', note: 'Area of the selected walls' }
const sameAsLoft: DeriveRule = {
  kind: 'calculated',
  rule: 'same_as',
  arg: 'loft_insulation_area',
  note: 'Same as the fogged loft area',
}

const items: WorkItem[] = [
  {
    id: 'woodworm.spray_floor',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Fogging: floor area',
    help: 'Insecticidal fogging of the floor timbers.',
    scope: 'floor',
    fields: [
      { field: 'spray_floor_area', label: 'Floor area to fog', unit: 'm²', kind: 'number', required: true, derive: roomFloor },
    ],
  },
  {
    id: 'woodworm.spray_boarded',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Fogging: boarded area',
    help: 'Fogging where the timbers are boarded over.',
    scope: 'room',
    fields: [
      { field: 'spray_timber_area', label: 'Boarded area to fog', unit: 'm²', kind: 'number', required: true },
    ],
  },
  {
    id: 'woodworm.gel_injection',
    issue: 'woodworm',
    iface: 'woodworm',
    label: '40.1 gel injection (paste treatment)',
    help: 'Gel injection at 100mm centres, plugged with dowels.',
    scope: 'room',
    fields: [
      { field: 'paste_treatment_area', label: 'Paste treatment area', unit: 'm²', kind: 'number', required: true },
    ],
  },
  {
    id: 'woodworm.loft_fogging',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Loft fogging',
    help: 'Fog the roof timbers, lifting and relaying the insulation if needed.',
    scope: 'room',
    fields: [
      {
        field: 'loft_insulation_area',
        label: 'Loft floor area to fog',
        unit: 'm²',
        kind: 'number',
        required: true,
        derive: roomFloor,
      },
      { field: 'include_lifting_loft_insulation', label: 'Lift the loft insulation first?', kind: 'boolean' },
      {
        field: 'lifting_area',
        label: 'Insulation area to lift',
        unit: 'm²',
        kind: 'number',
        unsetGuard: 0,
        showWhen: { field: 'include_lifting_loft_insulation', equals: true },
        pricedWhenHidden: true,
        derive: sameAsLoft,
      },
      { field: 'include_relaying_loft_insulation', label: 'Relay the loft insulation after?', kind: 'boolean' },
      {
        field: 'relaying_area',
        label: 'Insulation area to relay',
        unit: 'm²',
        kind: 'number',
        unsetGuard: 0,
        showWhen: { field: 'include_relaying_loft_insulation', equals: true },
        pricedWhenHidden: true,
        derive: sameAsLoft,
      },
    ],
  },
  {
    id: 'woodworm.staircase_fogging',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Staircase fogging',
    help: 'Count the steps to be treated.',
    scope: 'room',
    requireAnyField: ['staircase_open_rear_steps', 'staircase_closed_rear_steps'],
    fields: [
      { field: 'staircase_open_rear_steps', label: 'Open-rear steps', kind: 'count' },
      { field: 'staircase_closed_rear_steps', label: 'Closed-rear steps (drill and plug)', kind: 'count' },
    ],
  },
  {
    id: 'woodworm.prep',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Preparatory work',
    help: 'Radiators, sockets, skirting and wallpaper to deal with first (room totals).',
    scope: 'room',
    requireAnyField: ['radiator_count', 'socket_count', 'skirting_length', 'wallpaper_area'],
    fields: [
      {
        field: 'radiator_count',
        label: 'Radiators to remove and cap',
        kind: 'count',
        derive: { kind: 'suggested', rule: 'woodworm_wall_radiators', note: 'Radiators on the affected walls' },
      },
      {
        field: 'socket_count',
        label: 'Socket fronts to remove and isolate',
        kind: 'count',
        derive: { kind: 'suggested', rule: 'woodworm_wall_sockets', note: 'Sockets on the affected walls' },
      },
      {
        field: 'skirting_length',
        label: 'Skirting to remove and set aside',
        unit: 'm',
        kind: 'number',
        derive: { kind: 'suggested', rule: 'woodworm_wall_skirting', note: 'Skirting on the affected walls' },
      },
      {
        field: 'wallpaper_area',
        label: 'Wallpaper to strip',
        unit: 'm²',
        kind: 'number',
        derive: { kind: 'suggested', rule: 'woodworm_wall_wallpaper_area', note: 'Area of the papered affected walls' },
      },
    ],
  },
  {
    id: 'woodworm.wall_plaster_removal',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Remove wall plaster',
    help: 'Hack off plaster or render from walls.',
    scope: 'walls',
    fields: [
      {
        field: 'wall_plaster_removal_area',
        label: 'Plaster/render to remove from walls',
        unit: 'm²',
        kind: 'number',
        required: true,
        derive: wallAreas,
      },
    ],
  },
  {
    id: 'woodworm.strip_out',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Other strip out',
    help: 'Stud walls and lath ceilings.',
    scope: 'room',
    requireAnyField: ['stud_walls_removal_area', 'lath_ceilings_area'],
    fields: [
      { field: 'stud_walls_removal_area', label: 'Stud walls to remove', unit: 'm²', kind: 'number' },
      {
        field: 'lath_ceilings_area',
        label: 'Plaster and lath ceilings to remove and de-nail',
        unit: 'm²',
        kind: 'number',
        derive: roomFloor,
      },
    ],
  },
  {
    id: 'woodworm.strip_floor',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Strip existing timber floor',
    help: 'Take up the existing timber floor.',
    scope: 'floor',
    fields: [
      {
        field: 'timber_floor_strip_area',
        label: 'Timber floor to strip',
        unit: 'm²',
        kind: 'number',
        required: true,
        derive: roomFloor,
      },
    ],
  },
  {
    id: 'woodworm.scrape_subfloor',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Scrape sub-floor',
    help: 'Scrape back and clear the sub-floor.',
    scope: 'floor',
    fields: [
      {
        field: 'scrape_subfloor_area',
        label: 'Sub-floor area to scrape',
        unit: 'm²',
        kind: 'number',
        required: true,
        derive: roomFloor,
      },
    ],
  },
  {
    id: 'woodworm.clear_debris',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Clear sub-floor debris',
    help: 'Remove loose debris from under a suspended floor.',
    scope: 'floor',
    fields: [
      {
        field: 'clear_sub_floor_debris_area',
        label: 'Area to clear',
        unit: 'm²',
        kind: 'number',
        required: true,
        derive: roomFloor,
      },
    ],
  },
  {
    id: 'woodworm.joists',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'New joists/timbers',
    help: 'Replacement joists and joist accessories.',
    scope: 'floor',
    requireAnyField: [
      'joist_entries',
      'endwrap_joists_lm',
      'wall_plate_lm',
      'bower_beams_count',
      'flitch_plates_count',
    ],
    fields: [
      { field: 'joist_entries', label: 'Joists (size, number, length)', kind: 'joists', options: JOIST_SIZES },
      { field: 'endwrap_joists_lm', label: 'Treat and endwrap joists', unit: 'm', kind: 'number' },
      { field: 'wall_plate_lm', label: 'Wall plate 100×25', unit: 'm', kind: 'number' },
      { field: 'bower_beams_count', label: 'Bower beams', unit: 'pairs', kind: 'count' },
      { field: 'flitch_plates_count', label: 'Flitch plates', unit: 'pairs', kind: 'count' },
    ],
  },
  {
    id: 'woodworm.flooring',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'New flooring',
    help: 'Replacement floor boards or sheets.',
    scope: 'floor',
    fields: [
      {
        field: 'flooring_type',
        label: 'Flooring type',
        kind: 'choice',
        required: true,
        options: [
          { value: 'weyrock_18mm', label: 'Weyrock 18mm' },
          { value: 'weyrock_22mm', label: 'Weyrock 22mm' },
          { value: 'std_tg_floorboards', label: 'Standard T&G floorboards' },
          { value: 'victorian_tg_floorboards', label: 'Victorian T&G floorboards' },
          { value: 'engineered_flooring_sheet', label: 'Engineered sheet' },
          { value: 'structural_engineered_flooring_sheet', label: 'Structural engineered (onto joists)' },
        ],
      },
      { field: 'flooring_area', label: 'Flooring area', unit: 'm²', kind: 'number', required: true, derive: roomFloor },
    ],
  },
  {
    id: 'woodworm.floor_insulation',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Suspended floor insulation',
    help: 'Insulation between the joists of a suspended floor.',
    scope: 'floor',
    fields: [
      {
        field: 'suspended_floor_insulation_area',
        label: 'Insulation area',
        unit: 'm²',
        kind: 'number',
        required: true,
        derive: roomFloor,
      },
    ],
  },
  {
    id: 'woodworm.protective_treatment',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Protective treatment to new timbers',
    help: 'Treatment of new replacement timbers.',
    scope: 'room',
    fields: [
      {
        field: 'protective_treatment_area',
        label: 'New timber area to treat',
        unit: 'm²',
        kind: 'number',
        required: true,
      },
    ],
  },
  {
    id: 'woodworm.stud_wall',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Build stud wall',
    help: 'New stud wall construction.',
    scope: 'walls',
    fields: [
      { field: 'stud_wall_area', label: 'Stud wall area', unit: 'm²', kind: 'number', required: true, derive: wallAreas },
    ],
  },
  {
    id: 'woodworm.plastering',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Plasterboard and skim',
    help: 'Board and/or skim the walls.',
    scope: 'walls',
    requireAnyField: ['plasterboard_area', 'skim_area'],
    fields: [
      { field: 'plasterboard_area', label: 'Plasterboard area', unit: 'm²', kind: 'number', derive: wallAreas },
      { field: 'skim_area', label: 'Skim area', unit: 'm²', kind: 'number', derive: wallAreas },
    ],
  },
  {
    id: 'woodworm.difficulty',
    issue: 'woodworm',
    iface: 'woodworm',
    label: 'Extra labour (woodworm)',
    help: 'Additional hours for difficult access or awkward work.',
    scope: 'room',
    fields: [{ field: 'difficulty_hours', label: 'Extra hours', unit: 'hours', kind: 'number', required: true }],
  },
]

const findings: FindingField[] = [
  {
    field: 'urgency',
    label: 'How urgent is the woodworm?',
    kind: 'choice',
    options: [
      { value: 'green', label: 'Green — advisory' },
      { value: 'amber', label: 'Amber — recommended' },
      { value: 'red', label: 'Red — urgent' },
    ],
  },
  {
    field: 'species_identified',
    label: 'Species identified',
    kind: 'choice',
    options: [
      { value: 'common_furniture_beetle', label: 'Common furniture beetle' },
      { value: 'deathwatch_beetle', label: 'Deathwatch beetle' },
      { value: 'house_longhorn', label: 'House longhorn beetle' },
      { value: 'powderpost_beetle', label: 'Powderpost beetle' },
      { value: 'unknown', label: 'Unknown' },
    ],
  },
  {
    field: 'infestation_status',
    label: 'Infestation status',
    kind: 'choice',
    options: [
      { value: 'active', label: 'Active' },
      { value: 'historic', label: 'Historic' },
      { value: 'uncertain', label: 'Uncertain' },
    ],
  },
  {
    field: 'severity',
    label: 'Severity',
    kind: 'choice',
    options: [
      { value: 'light', label: 'Light' },
      { value: 'moderate', label: 'Moderate' },
      { value: 'severe', label: 'Severe' },
    ],
  },
  { field: 'structural_damage', label: 'Any damage to load-bearing timber?', kind: 'boolean' },
]

export const woodworm: CatalogueModule = {
  items,
  findings,
  discriminators: [],
  structural: [],
}
