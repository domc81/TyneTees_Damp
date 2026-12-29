// Which work items are live, which walls they cover, and what has been accepted.

import { CATALOGUE, getItem } from './catalogue'
import type { WorkField, WorkItem } from './catalogue/types'
import type { CaptureRoom, CaptureV2, CaptureWall, FieldValue, WorkItemState } from './types'
import { matches } from './util'

/** A room, or (room undefined) the whole-property level. */
export interface Scope {
  capture: CaptureV2
  room?: CaptureRoom
}

export interface ItemRef {
  roomId?: string
  itemId: string
}

export function scopesOf(capture: CaptureV2): Scope[] {
  return [...capture.rooms.map((room) => ({ capture, room })), { capture }]
}

export function scopeFor(capture: CaptureV2, roomId?: string): Scope | undefined {
  if (roomId === undefined) return { capture }
  const room = capture.rooms.find((r) => r.id === roomId)
  return room ? { capture, room } : undefined
}

export function statesOf(scope: Scope): Record<string, WorkItemState> {
  return scope.room ? scope.room.work : scope.capture.property_works
}

/** Catalogue items that can exist at this level. */
export function itemsIn(scope: Scope): WorkItem[] {
  return CATALOGUE.filter((i) => (i.issue === 'property') === !scope.room)
}

/** A stored value that has been accepted (a suggestion has not). */
export function acceptedValue(state: WorkItemState | undefined, field: string): FieldValue | undefined {
  if (!state || state.source[field] === 'suggested') return undefined
  return state.values[field]
}

export function isActive(scope: Scope, item: WorkItem): boolean {
  const { room, capture } = scope
  if ((item.issue === 'property') === !!room) return false
  if (room && item.issue !== 'property' && !room.issues.includes(item.issue)) return false
  if (item.companionOf) {
    return item.companionOf.some((id) => {
      const parent = getItem(id)
      return !!parent && isActive(scope, parent)
    })
  }
  const when = item.activeWhenFinding
  if (when) {
    const rooms = room ? [room] : capture.rooms
    return rooms.some((r) =>
      Object.values(r.findings).some((f) => f?.[when.field] === when.equals)
    )
  }
  return statesOf(scope)[item.id]?.on === true
}

export function wallIdsOf(scope: Scope, item: WorkItem): string[] {
  const room = scope.room
  if (!room || !isActive(scope, item)) return []
  const ids = item.companionOf
    ? item.companionOf.flatMap((id) => {
        const parent = getItem(id)
        return parent ? wallIdsOf(scope, parent) : []
      })
    : statesOf(scope)[item.id]?.wall_ids ?? []
  return room.walls.filter((w) => ids.includes(w.id)).map((w) => w.id)
}

export function selectedWalls(scope: Scope, item: WorkItem): CaptureWall[] {
  const ids = wallIdsOf(scope, item)
  return scope.room ? scope.room.walls.filter((w) => ids.includes(w.id)) : []
}

export function wallHeight(room: CaptureRoom, wall: CaptureWall): number | undefined {
  return wall.height_m ?? room.shape.height_m
}

/** Walls that go into damp.walls, where the mapping prices radiators, sockets and skirting. */
export function dampWalls(scope: Scope): CaptureWall[] {
  const room = scope.room
  if (!room || !room.issues.includes('damp')) return []
  const selected = new Set(
    itemsIn(scope)
      .filter((i) => i.iface === 'damp' && i.scope === 'walls')
      .flatMap((i) => wallIdsOf(scope, i))
  )
  return room.walls.filter((w) => w.affected.includes('damp') || selected.has(w.id))
}

/** The accepted value a showWhen / same_as refers to, wherever in this level it lives. */
export function lookupField(scope: Scope, item: WorkItem, field: string): unknown {
  const states = statesOf(scope)
  const own = acceptedValue(states[item.id], field)
  if (own !== undefined) return own
  for (const other of itemsIn(scope)) {
    if (other.id === item.id || !isActive(scope, other)) continue
    if (other.fields.some((f) => f.field === field)) return acceptedValue(states[other.id], field)
  }
  const toggle = itemsIn(scope).find((i) => i.onField === field && i.iface === item.iface)
  if (toggle) return isActive(scope, toggle)
  return item.issue === 'property' ? undefined : scope.room?.findings[item.issue]?.[field]
}

export function isShown(scope: Scope, item: WorkItem, field: WorkField): boolean {
  const when = field.showWhen
  if (!when) return true
  return matches(lookupField(scope, item, when.field), when.equals) !== (when.not === true)
}

export function isItemActive(capture: CaptureV2, ref: ItemRef): boolean {
  const scope = scopeFor(capture, ref.roomId)
  const item = getItem(ref.itemId)
  return !!scope && !!item && isActive(scope, item)
}

export function activeWallIds(capture: CaptureV2, ref: ItemRef): string[] {
  const scope = scopeFor(capture, ref.roomId)
  const item = getItem(ref.itemId)
  return scope && item ? wallIdsOf(scope, item) : []
}
