// Whole-property work items (PIV, additional works, travel). Gating mirrors
// mapTypeSpecificAdditionalWorks, mapSharedAdditionalWorks, mapSitePreparation,
// mapTimberSurvey's fallbacks and the PIV block of lib/survey-mapping.ts.

import type { IssueType } from '../../../types/survey-wizard.types'
import type { CatalogueModule, ShowWhen, WorkItem } from './types'

const LOFT_TYPES = ['loft_heated', 'loft_unheated']
const loftPiv: ShowWhen = { field: 'piv_type', equals: LOFT_TYPES }
const wallPiv: ShowWhen = { field: 'piv_type', equals: 'wall_mounted' }
const needsLoftPiv = { itemId: 'property.piv', field: 'piv_type', equals: LOFT_TYPES }
const NOT_CONDENSATION: IssueType[] = ['damp', 'timber_decay', 'woodworm']

type Shell = Pick<WorkItem, 'id' | 'label' | 'help' | 'fields'> & Partial<WorkItem>

const property_ = (item: Shell): WorkItem => ({
  issue: 'property',
  iface: 'additional',
  scope: 'property',
  ...item,
})

const items: WorkItem[] = [
  property_({
    id: 'property.piv',
    iface: 'piv',
    label: 'PIV unit (positive input ventilation)',
    help: 'Whole-property ventilation system.',
    onField: 'piv_recommended',
    pricedForIssues: ['condensation'],
    fields: [
      {
        field: 'piv_type',
        label: 'PIV type',
        kind: 'choice',
        required: true,
        options: [
          { value: 'loft_heated', label: 'Loft, heated' },
          { value: 'loft_unheated', label: 'Loft, unheated' },
          { value: 'wall_mounted', label: 'Wall mounted' },
        ],
        unsupportedOptions: [{ value: 'none', reason: 'Switch the PIV item off instead.' }],
      },
      { field: 'piv_unit_count', label: 'Number of PIV units', kind: 'count', required: true, min: 1 },
      { field: 'electrical_pack_count', label: 'Electrical packs', kind: 'count', help: '0 = none needed.' },
      { field: 'sarkvent_count', label: 'Sarkvents', kind: 'count', showWhen: loftPiv, help: '0 = none needed.' },
      { field: 'core_hole_count', label: 'Core holes', kind: 'count', showWhen: wallPiv, help: '0 = none needed.' },
      {
        field: 'ducting_components_as_exists',
        label: 'Use the existing ducting layout?',
        kind: 'boolean',
        showWhen: wallPiv,
      },
      {
        field: 'joinery_ducting_boxwork_lm',
        label: 'Joinery boxwork to hide ducting',
        unit: 'm',
        kind: 'number',
        showWhen: wallPiv,
        help: '0 = none. A minimum of 2.4 metres is charged.',
      },
    ],
  }),
  property_({
    id: 'property.loft_hatch_new',
    label: 'New loft hatch and ladder',
    help: 'Fold-down ladder with handrail. Loft PIV installations only.',
    onField: 'loft_hatch_new_required',
    requiresAnyItem: ['property.piv'],
    requiresItemValue: needsLoftPiv,
    pricedForIssues: ['condensation'],
    fields: [],
  }),
  property_({
    id: 'property.loft_hatch_enlarge',
    label: 'Enlarge existing loft hatch',
    help: 'Loft PIV installations only.',
    onField: 'loft_hatch_enlarge_required',
    requiresAnyItem: ['property.piv'],
    requiresItemValue: needsLoftPiv,
    pricedForIssues: ['condensation'],
    fields: [],
  }),
  property_({
    id: 'property.ducting',
    label: 'PIV ducting components',
    help: 'Ducting parts for the PIV run.',
    pricedForIssues: ['condensation'],
    fields: [
      {
        field: 'ducting_components',
        label: 'Ducting components (type and number)',
        kind: 'ducting',
        required: true,
        options: [
          { value: 'flexible_duct', label: 'Insulated flexi 3m' },
          { value: 'rigid_duct', label: 'Ducting 1m length' },
          { value: 'duct_elbow', label: 'Round elbow' },
          { value: 'duct_connector', label: 'Round straight connector' },
          { value: 'round_1m', label: 'Round 1m' },
          { value: 'flat_to_round_adaptor', label: 'Flat to round adaptor' },
          { value: 'flat_straight_connector', label: 'Flat straight connector' },
          { value: 'flat_horizontal_bend', label: 'Flat horizontal bend' },
          { value: 'flat_vertical_bend', label: 'Flat vertical bend' },
          { value: 'flat_1m', label: 'Flat 1m' },
          { value: 'grille', label: 'Grille' },
        ],
      },
    ],
  }),
  property_({
    id: 'property.joist_extras',
    label: 'Joist extras (whole property)',
    help: 'Use only if you have not entered these room by room: room figures replace these.',
    pricedForIssues: ['timber_decay'],
    requireAnyField: ['joist_endwrap_count', 'wall_plate_count', 'bower_beam_pairs', 'flitch_plate_pairs'],
    fields: [
      { field: 'joist_endwrap_count', label: 'Treat and endwrap joists', unit: 'm', kind: 'number' },
      { field: 'wall_plate_count', label: 'Wall plate 100×25', unit: 'm', kind: 'number' },
      { field: 'bower_beam_pairs', label: 'Bower beams', unit: 'pairs', kind: 'count' },
      { field: 'flitch_plate_pairs', label: 'Flitch plates', unit: 'pairs', kind: 'count' },
    ],
  }),
  property_({
    id: 'property.floor_insulation',
    label: 'Suspended FLOOR insulation (whole property)',
    help: 'Use only if you have not entered floor insulation room by room: room figures replace this.',
    onField: 'need_insulation',
    pricedForIssues: ['timber_decay'],
    fields: [
      {
        field: 'warmline_insulation_area',
        label: 'Suspended FLOOR insulation area',
        unit: 'm²',
        kind: 'number',
        required: true,
        min: 0.01,
      },
    ],
  }),
  property_({
    id: 'property.plastering_extras',
    label: 'Plastering extras',
    help: 'Beads and extra plastering labour for the whole property.',
    pricedForIssues: NOT_CONDENSATION,
    requireAnyField: [
      'stop_bead_count',
      'corner_bead_24_count',
      'corner_bead_30_count',
      'difficulty_hours_plastering',
    ],
    fields: [
      { field: 'stop_bead_count', label: 'Stop beads', kind: 'count' },
      { field: 'corner_bead_24_count', label: 'Corner beads (2.4m)', kind: 'count' },
      { field: 'corner_bead_30_count', label: 'Corner beads (3m)', kind: 'count' },
      { field: 'difficulty_hours_plastering', label: 'Extra plastering labour', unit: 'hours', kind: 'number' },
    ],
  }),
  property_({
    id: 'property.floor_protection',
    label: 'Floor protection boards',
    help: 'Antinox HD boards, each 2.4m × 1.2m.',
    pricedForIssues: NOT_CONDENSATION,
    fields: [{ field: 'antinox_board_count', label: 'Antinox boards', kind: 'count', required: true }],
  }),
  property_({
    id: 'property.airbricks',
    label: 'Airbricks',
    help: 'Clean, upgrade or add airbricks.',
    requireAnyField: ['airbrick_clean_count', 'airbrick_upgrade_count', 'airbrick_new_count'],
    fields: [
      { field: 'airbrick_clean_count', label: 'Existing airbricks to clean out', kind: 'count' },
      { field: 'airbrick_upgrade_count', label: 'Existing airbricks to upgrade', kind: 'count' },
      { field: 'airbrick_new_count', label: 'New airbricks to install', kind: 'count' },
    ],
  }),
  property_({
    id: 'property.spray_treatment',
    label: 'Spray treatment (whole property)',
    help: 'Total area to fog across the property, on top of any room-by-room treatment.',
    pricedForIssues: NOT_CONDENSATION,
    fields: [
      { field: 'spray_treatment_area', label: 'Total treatment area', unit: 'm²', kind: 'number', required: true },
    ],
  }),
  property_({
    id: 'property.spray_difficulty',
    label: 'Extra labour for spraying',
    help: 'Additional hours for difficult spray access.',
    pricedForIssues: ['damp'],
    fields: [{ field: 'spray_difficulty_hours', label: 'Extra hours', unit: 'hours', kind: 'number', required: true }],
  }),
  property_({
    id: 'property.drains',
    label: 'Drains',
    help: 'Optional drainage, customer choice.',
    pricedForIssues: ['damp'],
    requireAnyField: ['aco_drain_length', 'french_drain_length'],
    fields: [
      { field: 'aco_drain_length', label: 'ACO drain', unit: 'm', kind: 'number' },
      { field: 'french_drain_length', label: 'French drain', unit: 'm', kind: 'number' },
    ],
  }),
  property_({
    id: 'property.aquaban',
    label: 'Aquaban system',
    help: 'Optional, customer choice.',
    pricedForIssues: ['damp'],
    fields: [{ field: 'aquaban_area', label: 'Aquaban area', unit: 'm²', kind: 'number', required: true }],
  }),
  property_({
    id: 'property.asbestos_tests',
    label: 'Asbestos tests',
    help: 'Samples to be tested before work starts.',
    fields: [{ field: 'asbestos_test_count', label: 'Number of tests', kind: 'count', required: true, min: 1 }],
  }),
  property_({
    id: 'property.skips',
    label: 'Skip hire',
    help: 'Skips needed for waste.',
    fields: [{ field: 'skip_count', label: 'Number of skips', kind: 'count', required: true, min: 1 }],
  }),
]

export const property: CatalogueModule = {
  items,
  findings: [],
  discriminators: [],
  structural: [
    { iface: 'additional', field: 'condensation_piv', to: 'capture.property_works["property.piv"]' },
    { iface: 'additional', field: 'distance_from_office', to: 'capture.travel' },
    { iface: 'additional', field: 'num_men_travelling', to: 'capture.travel' },
  ],
}
