// Geometry-driven values. `calculated` follows the geometry until overridden;
// `suggested` is never emitted until accepted.

import { getItem } from './catalogue'
import type { DeriveRule, WorkField, WorkItem } from './catalogue/types'
import {
  acceptedValue,
  dampWalls,
  isActive,
  isShown,
  itemsIn,
  lookupField,
  scopeFor,
  scopesOf,
  selectedWalls,
  statesOf,
  wallHeight,
  type Scope,
} from './active'
import type { CaptureV2, CaptureWall, FieldValue, ValueSource } from './types'
import { clone, round4, stable } from './util'

export interface DeriveDrift {
  roomId?: string
  itemId: string
  field: string
  source: ValueSource
  value: FieldValue
  derived: FieldValue
}

const MOULD_BANDS: Record<string, number> = { light: 3, moderate: 6, severe: 12 }
const MEMBRANE_HEIGHTS: Record<string, number> = { '1m': 1, '1.2m': 1.2, '2m': 2 }

const positive = (n: number | undefined) => (n !== undefined && n > 0 ? round4(n) : undefined)
const total = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

function wallArea(scope: Scope, walls: CaptureWall[]): number | undefined {
  const heights = walls.map((w) => (scope.room ? wallHeight(scope.room, w) : undefined))
  if (heights.some((h) => !h)) return undefined
  return positive(total(walls.map((w, i) => w.length_m * (heights[i] as number))))
}

/** Walls affected by the issue that are not already charged as damp walls. */
function issueWalls(scope: Scope, issue: 'timber_decay' | 'woodworm'): CaptureWall[] {
  const damp = new Set(dampWalls(scope).map((w) => w.id))
  return (scope.room?.walls ?? []).filter((w) => w.affected.includes(issue) && !damp.has(w.id))
}

function treatedWallArea(scope: Scope): number | undefined {
  const membrane = getItem('damp.membrane')
  if (membrane && isActive(scope, membrane)) {
    const state = statesOf(scope)[membrane.id]
    const height = MEMBRANE_HEIGHTS[String(acceptedValue(state, 'membrane_height'))]
    const lengths = acceptedValue(state, 'membrane_wall_lengths') as number[] | undefined
    return height && lengths ? positive(total(lengths) * height) : undefined
  }
  const tanking = getItem('damp.tanking')
  if (tanking && isActive(scope, tanking)) {
    return positive(acceptedValue(statesOf(scope)[tanking.id], 'tanking_area') as number | undefined)
  }
  return undefined
}

function compute(scope: Scope, item: WorkItem, rule: DeriveRule): FieldValue | undefined {
  const room = scope.room
  const walls = () => selectedWalls(scope, item)
  switch (rule.rule) {
    case 'wall_lengths': {
      const lengths = walls().map((w) => w.length_m).filter((n) => n > 0)
      return lengths.length ? lengths.map(round4) : undefined
    }
    case 'sum_wall_lengths':
      return positive(total(walls().map((w) => w.length_m)))
    case 'sum_wall_areas':
      return wallArea(scope, walls())
    case 'floor_area':
      return positive((room?.shape.length_m ?? 0) * (room?.shape.width_m ?? 0))
    case 'treated_wall_area':
      return treatedWallArea(scope)
    case 'same_as': {
      const arg = rule.arg ?? ''
      const colon = arg.indexOf(':')
      const value =
        colon < 0
          ? lookupField(scope, item, arg)
          : acceptedValue(statesOf(scope)[arg.slice(0, colon)], arg.slice(colon + 1))
      return typeof value === 'number' ? positive(value) : undefined
    }
    case 'mould_band': {
      if (item.issue === 'property') return undefined
      const severity = room?.findings[item.issue]?.[rule.arg ?? 'mould_severity']
      return typeof severity === 'string' ? MOULD_BANDS[severity] : undefined
    }
    default: {
      const issue = rule.rule.startsWith('timber_') ? 'timber_decay' : 'woodworm'
      const affected = issueWalls(scope, issue)
      if (rule.rule.endsWith('_radiators')) return positive(total(affected.map((w) => w.radiators)))
      if (rule.rule.endsWith('_sockets')) return positive(total(affected.map((w) => w.sockets)))
      if (rule.rule.endsWith('_skirting')) {
        return positive(total(affected.map((w) => w.skirting_length ?? w.length_m)))
      }
      return wallArea(scope, affected.filter((w) => w.has_wallpaper))
    }
  }
}

/** What the measurements give now for a field, if anything. */
export function derivedValue(scope: Scope, item: WorkItem, field: WorkField): FieldValue | undefined {
  return field.derive && isShown(scope, item, field) ? compute(scope, item, field.derive) : undefined
}

/** Fields that were blank on an imported survey: deriving them must not change its price. */
function frozenKeys(scope: Scope): string[] {
  const bag = scope.room ? scope.room.passthrough : scope.capture.passthrough
  return (bag?.frozen as string[] | undefined) ?? []
}

export function applyDerivations(input: CaptureV2): { capture: CaptureV2; provenance: DeriveDrift[] } {
  const capture = clone(input)
  const drift = new Map<string, DeriveDrift>()

  // Repeat until stable so that chains (lengths -> area -> same_as) resolve.
  for (let pass = 0, changed = true; changed && pass < 10; pass++) {
    changed = false
    drift.clear()
    for (const scope of scopesOf(capture)) {
      const states = statesOf(scope)
      const frozen = frozenKeys(scope)
      for (const item of itemsIn(scope)) {
        if (!isActive(scope, item)) continue
        for (const f of item.fields) {
          if (!f.derive) continue
          const state = states[item.id]
          const source = state?.source[f.field]
          const value = state?.values[f.field]
          const derived = derivedValue(scope, item, f)

          if (value !== undefined && (source === 'surveyor' || source === 'ai' || source === undefined)) {
            if (derived !== undefined && stable(derived) !== stable(value)) {
              drift.set(`${scope.room?.id}|${item.id}|${f.field}`, {
                roomId: scope.room?.id,
                itemId: item.id,
                field: f.field,
                source: source ?? 'surveyor',
                value,
                derived,
              })
            }
            continue
          }
          if (derived === undefined) {
            if (state && value !== undefined) {
              delete state.values[f.field]
              delete state.source[f.field]
              changed = true
            }
            continue
          }
          const kind = frozen.includes(`${item.id}|${f.field}`) ? 'suggested' : f.derive.kind
          if (source === kind && stable(value) === stable(derived)) continue
          const target = (states[item.id] ??= { on: false, values: {}, source: {} })
          target.values[f.field] = derived
          target.source[f.field] = kind
          changed = true
        }
      }
    }
  }
  return { capture, provenance: Array.from(drift.values()) }
}

export function acceptSuggestion(
  input: CaptureV2,
  ref: { roomId?: string; itemId: string; field: string }
): CaptureV2 {
  const capture = clone(input)
  const scope = scopeFor(capture, ref.roomId)
  const state = scope ? statesOf(scope)[ref.itemId] : undefined
  if (state && state.source[ref.field] === 'suggested') state.source[ref.field] = 'surveyor'
  return capture
}
