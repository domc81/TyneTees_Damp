// Deterministic pre-submission checks. Blocks stop submission; warnings do not.

import { acceptedValue, dampWalls, isActive, isShown, itemsIn, scopesOf, selectedWalls, statesOf, wallHeight, type Scope } from './active'
import { DISCRIMINATORS, FINDINGS, getItem } from './catalogue'
import type { WorkField, WorkItem } from './catalogue/types'
import type { CaptureV2 } from './types'
import { findNonFinite, hasContent, matches } from './util'

export interface CheckItem {
  id: string
  severity: 'block' | 'warn'
  message: string
  roomId?: string
  itemId?: string
  field?: string
  wallId?: string
}

export interface CheckPhoto {
  step: string
  category: string
}

const FRONT_PHOTO = ['property_front', 'building_exterior', 'street_view']
const QUANTITY = ['number', 'count', 'lengths', 'joists', 'ducting']
const ISSUE_NAMES: Record<string, string> = {
  damp: 'damp',
  condensation: 'condensation',
  timber_decay: 'timber decay',
  woodworm: 'woodworm',
}

const answered = (v: unknown) =>
  v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0)

/** A quantity of 0 is empty; a choice or yes/no only has to be answered. */
function filled(field: WorkField, value: unknown): boolean {
  return QUANTITY.includes(field.kind) ? hasContent(value) : answered(value)
}

export function runChecks(capture: CaptureV2, { photos }: { photos: CheckPhoto[] }): CheckItem[] {
  const out: CheckItem[] = []
  const add = (severity: 'block' | 'warn', code: string, message: string, at: Partial<CheckItem> = {}) => {
    const key = [code, at.roomId, at.itemId, at.field, at.wallId].filter(Boolean).join(':')
    out.push({ id: key, severity, message, ...at })
  }

  for (const path of findNonFinite(capture)) {
    add('block', 'non_finite', `A number is invalid (${path}). Re-enter it.`, { field: path })
  }

  if (capture.rooms.length === 0) {
    add('block', 'no_rooms', 'Add at least one room.')
  }
  if (!photos.some((p) => p.step === 'site_details' && FRONT_PHOTO.includes(p.category))) {
    add('block', 'front_photo', 'Take a photo of the front of the property.')
  }
  const { distance_from_office, num_men_travelling } = capture.travel
  if (distance_from_office === undefined) {
    add('block', 'travel', 'Enter the distance from the office (miles).', { field: 'distance_from_office' })
  }
  if (!num_men_travelling) {
    add('block', 'travel', 'Enter the number of men travelling.', { field: 'num_men_travelling' })
  }

  const jobIssues = new Set(capture.rooms.flatMap((r) => r.issues))

  for (const scope of scopesOf(capture)) {
    checkFindings(scope, add)
    checkWork(scope, jobIssues, add)
  }
  return out
}

type Add = (severity: 'block' | 'warn', code: string, message: string, at?: Partial<CheckItem>) => void

function checkFindings(scope: Scope, add: Add) {
  const room = scope.room
  if (!room) return
  const roomId = room.id
  for (const issue of room.issues) {
    const found = room.findings[issue] ?? {}
    const hasReading = issue === 'damp' && room.walls.some((w) => w.readings.length > 0)
    if (!hasReading && !Object.values(found).some(answered)) {
      add('block', 'no_finding', `${room.name}: record what you found for ${ISSUE_NAMES[issue]}.`, {
        roomId,
        field: issue,
      })
    }
    for (const f of FINDINGS[issue]) {
      const shown = !f.showWhen || matches(found[f.showWhen.field], f.showWhen.equals) !== (f.showWhen.not === true)
      if (f.required && shown && !answered(found[f.field])) {
        add('block', 'finding_required', `${room.name}: answer "${f.label}".`, { roomId, field: f.field })
      }
    }
  }
  if (room.issues.includes('damp')) {
    for (const wall of room.walls) {
      if (wall.affected.includes('damp') && wall.readings.length === 0) {
        add('block', 'wall_reading', `${room.name}: add a moisture reading for ${wall.label}.`, {
          roomId,
          wallId: wall.id,
        })
      }
    }
    for (const wall of dampWalls(scope)) {
      if (wall.has_wallpaper && !wallHeight(room, wall)) {
        add('block', 'wall_height', `${room.name}: enter the height of ${wall.label}.`, {
          roomId,
          wallId: wall.id,
        })
      }
    }
  }
}

function checkWork(scope: Scope, jobIssues: Set<string>, add: Add) {
  const room = scope.room
  const roomId = room?.id
  const where = room ? `${room.name}: ` : ''
  const states = statesOf(scope)
  const active = itemsIn(scope).filter((i) => isActive(scope, i))
  const isOn = (id: string) => active.some((i) => i.id === id)

  for (const d of DISCRIMINATORS) {
    if (!d.exclusive) continue
    const on = d.options.filter((o) => o.itemIds.some(isOn))
    if (on.length > 1) {
      const names = on.flatMap((o) => o.itemIds.filter(isOn)).map((id) => getItem(id)?.label ?? id)
      add('block', 'exclusive', `${where}choose only one of ${names.join(' or ')}.`, { roomId, field: d.field })
    }
  }

  for (const item of active) {
    const state = states[item.id]
    const at = { roomId, itemId: item.id }
    for (const f of item.fields) {
      if (state?.source[f.field] === 'suggested' && state.values[f.field] !== undefined) {
        const frozen = (room ?? scope.capture).passthrough?.frozen as string[] | undefined
        // Blank on an imported survey: the old costing may still be estimating it.
        const effect = frozen?.includes(`${item.id}|${f.field}`)
          ? 'was blank on the original survey; accept the suggestion or type the figure'
          : 'has a suggested value you have not accepted, so it is not costed'
        add('warn', 'suggestion', `${where}${item.label}: "${f.label}" ${effect}.`, {
          ...at,
          field: f.field,
        })
      }
      if (!isShown(scope, item, f)) continue
      const value = acceptedValue(state, f.field)
      if (f.required && !filled(f, value)) {
        add('block', 'required', `${where}${item.label}: enter "${f.label}".`, { ...at, field: f.field })
      } else if (f.min !== undefined && typeof value === 'number' && value < f.min) {
        add('block', 'min', `${where}${item.label}: "${f.label}" must be at least ${f.min}.`, { ...at, field: f.field })
      }
    }
    const any = item.requireAnyField
    if (any && !any.some((name) => hasContent(acceptedValue(state, name)))) {
      const labels = item.fields.filter((f) => any.includes(f.field)).map((f) => f.label)
      add('block', 'require_any', `${where}${item.label}: enter at least one of ${labels.join(', ')}.`, at)
    }
    if (item.requiresAnyItem && !item.requiresAnyItem.some(isOn)) {
      const labels = item.requiresAnyItem.map((id) => getItem(id)?.label ?? id)
      add('block', 'requires_item', `${where}${item.label} is only priced with ${labels.join(' or ')}.`, at)
    }
    const needed = item.requiresItemValue
    if (needed && isOn(needed.itemId) && !matches(acceptedValue(states[needed.itemId], needed.field), needed.equals)) {
      const other = getItem(needed.itemId)
      const wanted = ([] as unknown[])
        .concat(needed.equals)
        .map((v) => other?.fields.find((f) => f.field === needed.field)?.options?.find((o) => o.value === v)?.label ?? v)
      add('block', 'requires_value', `${where}${item.label} is only priced when ${other?.label ?? needed.itemId} is ${wanted.join(' or ')}.`, at)
    }
    if (needsHeight(scope, item)) {
      add('block', 'height', `${where}${item.label}: enter the wall height.`, at)
    }
    if (item.pricedForIssues && !item.pricedForIssues.some((i) => jobIssues.has(i))) {
      const names = item.pricedForIssues.map((i) => ISSUE_NAMES[i]).join(' or ')
      add('warn', 'not_charged', `${where}${item.label} will not be charged: it is only priced on jobs with ${names}.`, at)
    }
  }
}

/** A wall area that cannot be worked out, and has not been typed in, for want of a height. */
function needsHeight(scope: Scope, item: WorkItem): boolean {
  const room = scope.room
  if (!room || item.scope !== 'walls') return false
  const state = statesOf(scope)[item.id]
  const areaMissing = item.fields.some(
    (f) => f.derive?.rule === 'sum_wall_areas' && !hasContent(acceptedValue(state, f.field))
  )
  return areaMissing && selectedWalls(scope, item).some((w) => !wallHeight(room, w))
}
