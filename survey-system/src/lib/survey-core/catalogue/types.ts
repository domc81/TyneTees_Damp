// =============================================================================
// Work-item catalogue shapes. A binding is `<iface>.<field>` against the legacy
// wizard types; every non-deprecated key is bound exactly once (enforced by
// scripts/core/coverage.ts).
// =============================================================================

import type { IssueType } from '../../../types/survey-wizard.types'

/** damp=DampRoomData, condensation=CondensationRoomData, timber_decay=TimberRoomData,
 *  woodworm=WoodwormRoomData, piv=CondensationPIV, additional=AdditionalWorks. */
export type IfaceId =
  | 'damp'
  | 'condensation'
  | 'timber_decay'
  | 'woodworm'
  | 'piv'
  | 'additional'

export type DeriveRuleId =
  | 'wall_lengths' // array of selected wall lengths
  | 'sum_wall_lengths'
  | 'sum_wall_areas' // length x (wall height ?? room height)
  | 'floor_area' // L x W
  | 'treated_wall_area' // damp: sum(membrane length x height), or tanking_area
  | 'same_as' // arg = field in same item, or `itemId:field`
  | 'mould_band' // arg = severity finding; light 3 / moderate 6 / severe 12
  | 'timber_wall_radiators'
  | 'timber_wall_sockets'
  | 'timber_wall_skirting'
  | 'timber_wall_wallpaper_area'
  | 'woodworm_wall_radiators'
  | 'woodworm_wall_sockets'
  | 'woodworm_wall_skirting'
  | 'woodworm_wall_wallpaper_area'

export interface DeriveRule {
  kind: 'calculated' | 'suggested'
  rule: DeriveRuleId
  arg?: string
  note: string
}

export interface FieldOption {
  value: string
  label: string
}

export interface UnsupportedOption {
  value: string
  reason: string
}

export interface ShowWhen {
  field: string
  /** An array means "any of these". */
  equals: string | number | boolean | (string | number | boolean)[]
  /** Shown unless it matches, so an unanswered question still shows the field. */
  not?: true
}

export type WorkFieldKind =
  | 'number'
  | 'count'
  | 'choice'
  | 'boolean'
  | 'lengths'
  | 'joists'
  | 'ducting'

export interface WorkField {
  field: string // legacy field name
  iface?: IfaceId // defaults to the item's iface
  label: string
  unit?: string
  kind: WorkFieldKind
  options?: FieldOption[] // choice; also the row choices of joists / ducting
  unsupportedOptions?: UnsupportedOption[]
  required?: boolean // required while the item is on and the field is shown
  min?: number
  max?: number // physical limit; see fieldRange for the default
  derive?: DeriveRule
  showWhen?: ShowWhen
  /** The mapping prices this even when its showWhen question was never answered yes, so
   *  importing a quantity answers the question. */
  pricedWhenHidden?: true
  /** The mapping falls back to another quantity when this is undefined, so a
   *  native capture must emit an explicit 0 when no accepted value exists. */
  unsetGuard?: 0
  help?: string
}

export type WorkScope = 'walls' | 'floor' | 'room' | 'property'

export interface WorkItem {
  id: string // `<iface>.<name>` or `property.<name>`; stored in the DB, never rename
  issue: IssueType | 'property'
  label: string
  help: string
  scope: WorkScope
  iface: IfaceId
  fields: WorkField[]
  onField?: string // legacy boolean equal to the item's `on`
  /** No switch of its own: active when any listed item is on; walls = union of theirs. */
  companionOf?: string[]
  activeWhenFinding?: { field: string; equals: string | number | boolean }
  /** The mapping prices this item even when its (non-exclusive) discriminator is unset/none. */
  pricedWithoutTreatment?: true
  requiresAnyItem?: string[] // priced only alongside one of these
  /** Priced only when that item is on AND its field has one of the `equals` values. */
  requiresItemValue?: { itemId: string; field: string; equals: ShowWhen['equals'] }
  requireAnyField?: string[] // at least one of these needs a quantity
  pricedForIssues?: IssueType[] // priced only when one of these issues is on the job
}

export interface Discriminator {
  field: string
  iface: IfaceId
  /** Priority order: with several options' items on, the first wins. */
  options: { value: string; itemIds: string[] }[]
  none?: string // value written when no option's item is on
  gateField?: string // boolean = any option on
  exclusive: boolean // true = items of different options cannot both be on
}

export interface FindingField {
  field: string
  label: string
  kind: 'choice' | 'multi' | 'boolean' | 'number'
  options?: FieldOption[]
  unsupportedOptions?: UnsupportedOption[]
  unit?: string
  max?: number
  required?: boolean
  showWhen?: ShowWhen
  help?: string
}

export interface StructuralBinding {
  iface: IfaceId
  field: string
  to: string // where the value lives in CaptureV2
}

/** One file per area of work; `findings` belong to the issue of the same name. */
export interface CatalogueModule {
  items: WorkItem[]
  findings: FindingField[]
  discriminators: Discriminator[]
  structural: StructuralBinding[]
}
