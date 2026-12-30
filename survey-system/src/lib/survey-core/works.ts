// The work list of a room or the whole property: what a capture screen shows,
// the edits it makes, and the plain-English summary of it.

import { isActive, isShown, itemsIn, scopeFor, scopesOf, statesOf, wallIdsOf, type ItemRef, type Scope } from './active'
import { DISCRIMINATORS, getItem } from './catalogue'
import type { WorkField, WorkItem } from './catalogue/types'
import { applyDerivations, derivedValue } from './derive'
import { wallIssues } from './rooms'
import type { DuctingComponent, JoistEntry } from '../../types/survey-wizard.types'
import type { CaptureRoom, CaptureV2, FieldValue, ValueSource, WorkItemState } from './types'
import { clone, hasContent, stable } from './util'

export type FieldState = 'calculated' | 'suggested' | 'accepted' | 'changed' | 'answered' | 'empty'

export interface FieldView {
  field: WorkField
  state: FieldState
  value?: FieldValue
  derived?: FieldValue
  ai?: true // the shown value came from an accepted suggestion
}

export interface ItemView {
  item: WorkItem
  active: boolean
  followUp: boolean // no switch of its own
  wallIds: string[]
  suggestedWallIds: string[]
  fields: FieldView[]
  kept: boolean // off, but holds values or walls entered earlier
}

export type FieldRef = ItemRef & { field: string }

export interface WorksLine {
  itemId: string
  label: string
  detail: string
  suggested: boolean
}

export interface WorksGroup {
  roomId?: string
  title: string
  lines: WorksLine[]
}

function fieldView(scope: Scope, item: WorkItem, field: WorkField, state?: WorkItemState): FieldView {
  const value = state?.values[field.field]
  if (value === undefined || value === '' || (Array.isArray(value) && !value.length)) {
    return { field, state: 'empty' }
  }
  const source = state?.source[field.field]
  if (source === 'calculated' || source === 'suggested') return { field, state: source, value }
  const derived = isActive(scope, item) ? derivedValue(scope, item, field) : undefined
  const ai = source === 'ai' ? { ai: true as const } : {}
  if (derived === undefined) return { field, state: 'answered', value, ...ai }
  return stable(derived) === stable(value)
    ? { field, state: 'accepted', value, ...ai }
    : { field, state: 'changed', value, derived, ...ai }
}

function itemView(scope: Scope, item: WorkItem): ItemView {
  const room = scope.room
  const state = statesOf(scope)[item.id]
  const active = isActive(scope, item)
  const wallIds = item.companionOf
    ? wallIdsOf(scope, item)
    : (room?.walls ?? []).filter((w) => state?.wall_ids?.includes(w.id)).map((w) => w.id)
  const suggestedWallIds =
    room && item.scope === 'walls' && !item.companionOf && !wallIds.length
      ? room.walls.filter((w) => wallIssues(room, w).some((i) => i === item.issue)).map((w) => w.id)
      : []
  const entered = Object.keys(state?.values ?? {}).some(
    (k) => state?.source[k] !== 'calculated' && state?.source[k] !== 'suggested'
  )
  return {
    item,
    active,
    followUp: !!(item.companionOf || item.activeWhenFinding),
    wallIds,
    suggestedWallIds,
    fields: item.fields.filter((f) => isShown(scope, item, f)).map((f) => fieldView(scope, item, f, state)),
    kept: !active && (entered || !!state?.wall_ids?.length),
  }
}

function viewsIn(scope: Scope): ItemView[] {
  return itemsIn(scope)
    .filter((i) => i.issue === 'property' || scope.room?.issues.includes(i.issue))
    .map((i) => itemView(scope, i))
    .filter((v) => v.active || !v.followUp)
}

/** Every item for that level, catalogue order. roomId undefined = whole property. */
export function worksView(capture: CaptureV2, roomId?: string): ItemView[] {
  const scope = scopeFor(applyDerivations(capture).capture, roomId)
  return scope ? viewsIn(scope) : []
}

// --- Editing -----------------------------------------------------------------

function edit(input: CaptureV2, ref: ItemRef, change: (state: WorkItemState, scope: Scope) => void): CaptureV2 {
  const capture = clone(input)
  const scope = scopeFor(capture, ref.roomId)
  if (scope) change((statesOf(scope)[ref.itemId] ??= { on: false, values: {}, source: {} }), scope)
  return applyDerivations(capture).capture
}

/** Never deletes values. */
export function switchItem(
  capture: CaptureV2,
  ref: ItemRef,
  on: boolean
): { capture: CaptureV2; switchedOff: string[] } {
  const switchedOff: string[] = []
  const next = edit(capture, ref, (state, scope) => {
    state.on = on
    if (!on) return
    for (const d of DISCRIMINATORS) {
      if (!d.exclusive || !d.options.some((o) => o.itemIds.includes(ref.itemId))) continue
      for (const id of d.options.filter((o) => !o.itemIds.includes(ref.itemId)).flatMap((o) => o.itemIds)) {
        const other = statesOf(scope)[id]
        if (!other?.on) continue
        other.on = false
        switchedOff.push(getItem(id)?.label ?? id)
      }
    }
  })
  return { capture: next, switchedOff }
}

export function setItemWalls(capture: CaptureV2, ref: ItemRef, wallIds: string[]): CaptureV2 {
  return edit(capture, ref, (state, scope) => {
    state.wall_ids = (scope.room?.walls ?? []).filter((w) => wallIds.includes(w.id)).map((w) => w.id)
  })
}

export function setWorkValue(capture: CaptureV2, ref: FieldRef, value: FieldValue | undefined): CaptureV2 {
  if (value === undefined) return restoreValue(capture, ref)
  return setSourcedValue(capture, ref, value, 'surveyor')
}

export function setSourcedValue(capture: CaptureV2, ref: FieldRef, value: FieldValue, source: ValueSource): CaptureV2 {
  return edit(capture, ref, (state) => {
    state.values[ref.field] = clone(value)
    state.source[ref.field] = source
  })
}

/** Drops the value so the derivation fills it again. */
export function restoreValue(capture: CaptureV2, ref: FieldRef): CaptureV2 {
  return edit(capture, ref, (state) => {
    delete state.values[ref.field]
    delete state.source[ref.field]
  })
}

// --- In words ----------------------------------------------------------------

const num = (n: number) => String(Math.round(n * 100) / 100)

export function describeValue(field: WorkField, value: FieldValue): string {
  const unit = field.unit ? ` ${field.unit}` : ''
  const option = (v: string) => field.options?.find((o) => o.value === v)?.label ?? v
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (typeof value === 'number') return `${num(value)}${unit}`
  if (typeof value === 'string') return option(value)
  if (field.kind === 'joists') {
    return (value as JoistEntry[])
      .map((j) => `${num(j.quantity)} × ${option(j.size)} at ${num(j.length)} m`)
      .join(', ')
  }
  if (field.kind === 'ducting') {
    return (value as DuctingComponent[]).map((d) => `${num(d.count)} × ${option(d.type)}`).join(', ')
  }
  return (value as number[]).map((n) => `${num(n)}${unit}`).join(', ')
}

const MEASURED = ['number', 'count', 'lengths', 'joists', 'ducting']

function detailOf(view: ItemView, room?: CaptureRoom): string {
  const given = view.fields.filter((f) => f.state !== 'suggested' && f.value !== false && hasContent(f.value))
  const measured = given.filter((f) => MEASURED.includes(f.field.kind)).length
  const parts = given.map(({ field, value }) => {
    const v = value as FieldValue
    if (field.kind === 'boolean') return field.label.replace(/\?$/, '')
    const words =
      field.kind === 'lengths'
        ? describeValue({ ...field, kind: 'number' }, (v as number[]).reduce((a, b) => a + b, 0))
        : describeValue(field, v)
    if (field.field === 'membrane_height') return `${words} high`
    if (field.kind === 'count' && !field.unit) return `${field.label}: ${words}`
    if (measured > 1 && MEASURED.includes(field.kind)) return `${field.label}: ${words}`
    return field.kind === 'lengths' ? `${words} long` : words
  })
  const walls = (room?.walls ?? []).flatMap((w, i) =>
    view.wallIds.includes(w.id) ? [w.label || `Wall ${i + 1}`] : []
  )
  if (walls.length) {
    const named = walls.some((w) => /wall/i.test(w)) ? '' : walls.length > 1 ? ' walls' : ' wall'
    const last = walls.pop() as string
    parts.unshift(`${walls.length ? `${walls.join(', ')} and ${last}` : last}${named}`)
  }
  return parts.join(' · ')
}

/** The active work and its accepted quantities only, rooms first, whole property last. */
export function describeWorks(capture: CaptureV2): WorksGroup[] {
  return scopesOf(applyDerivations(capture).capture)
    .map((scope) => ({
      ...(scope.room ? { roomId: scope.room.id } : {}),
      title: scope.room?.name ?? 'Whole property',
      lines: viewsIn(scope)
        .filter((v) => v.active)
        .map((v) => ({
          itemId: v.item.id,
          label: v.item.label,
          detail: detailOf(v, scope.room),
          suggested: v.fields.some((f) => f.state === 'suggested'),
        })),
    }))
    .filter((g) => g.lines.length)
}
