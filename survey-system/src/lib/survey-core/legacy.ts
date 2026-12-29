// CaptureV2 <-> today's wizard shapes.
//
// Both directions share one "projection": capture -> { legacy key: {value, sig} }.
// fromLegacy keeps the original objects plus the signatures of that projection.
// toLegacy writes a key only when its signature has changed since import;
// otherwise the original value (or absence) is left exactly as it was.

import type { IssueType, SurveyRoomRow, SurveyWizardData } from '../../types/survey-wizard.types'
import { acceptedValue, dampWalls, isActive, isShown, itemsIn, statesOf, type Scope } from './active'
import { DISCRIMINATORS, FINDINGS } from './catalogue'
import type { Discriminator, IfaceId, WorkItem } from './catalogue/types'
import type {
  CaptureReading,
  CaptureRoom,
  CaptureV2,
  CaptureWall,
  FieldValue,
  IssueFindings,
  JsonObject,
  WorkItemState,
} from './types'
import { clone, findNonFinite, hasContent, stable } from './util'

export type LegacyRoom = Omit<SurveyRoomRow, 'survey_id'>
export interface LegacySurvey {
  survey_data: SurveyWizardData
  rooms: LegacyRoom[]
}

/**
 * The only survey_data keys a capture owns. toLegacy also echoes everything else
 * (photos, handover_tracking, wizard_step...) as it was AT IMPORT, so a save must
 * merge these keys into the current row and leave the others alone, or it would
 * overwrite photos uploaded since.
 */
export const CAPTURE_SURVEY_KEYS = [
  'site_details',
  'external_inspection',
  'additional_works',
  'proposal_items',
  'limitations',
  'surveyor_additional_comments',
] as const

type Obj = Record<string, unknown>
type Entry = { v: unknown; sig: string }
type Entries = Record<string, Entry>
type Sigs = Record<string, string>

const ROOM_IFACES: IssueType[] = ['damp', 'condensation', 'timber_decay', 'woodworm']
const EMPTY_EXTERNAL = {
  building_defects_found: false,
  building_defects: [],
  wall_tie_concern: false,
  cracking_concern: false,
}

const entry = (v: unknown, sig = stable(v)): Entry => ({ v, sig })
const sigsOf = (entries: Entries): Sigs =>
  Object.fromEntries(Object.entries(entries).map(([k, e]) => [k, e.sig]))
const asObj = (v: unknown): Obj | undefined =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : undefined

/** Original object with only the changed keys rewritten; undefined when there is nothing to hold. */
function merge(original: Obj | undefined, entries: Entries, pristine: Sigs = {}): Obj {
  const out: Obj = clone(original ?? {})
  for (const key of Array.from(new Set([...Object.keys(entries), ...Object.keys(pristine)]))) {
    const e = entries[key]
    if (e && pristine[key] === e.sig) continue
    if (!e || e.v === undefined) delete out[key]
    else out[key] = clone(e.v)
  }
  return out
}

// --- Walls -------------------------------------------------------------------

function readingEntries(r: CaptureReading): Entries {
  return {
    location: entry(r.location ?? `${r.height_m} m above floor`),
    reading: entry(r.value),
    depth: entry(r.depth_mm ?? 0),
  }
}

function emitReading(r: CaptureReading): Obj {
  return merge(asObj(r.passthrough?.original), readingEntries(r), r.passthrough?.sigs as Sigs | undefined)
}

function wallEntries(room: CaptureRoom, w: CaptureWall): Entries {
  return {
    name: entry(w.label),
    length: entry(w.length_m),
    height: entry(w.height_m ?? room.shape.height_m ?? 0),
    has_wallpaper: entry(w.has_wallpaper),
    radiator_count: entry(w.radiators),
    socket_count: entry(w.sockets),
    skirting_length: entry(w.skirting_length ?? w.length_m),
    moisture_readings: entry(w.readings.map(emitReading)),
  }
}

function emitWall(room: CaptureRoom, w: CaptureWall): Obj {
  return merge(asObj(w.passthrough?.original), wallEntries(room, w), w.passthrough?.sigs as Sigs | undefined)
}

// --- Projection of work items ------------------------------------------------

/** For a key the mapping falls back on: does the quantity it would fall back to exist? */
function fallbackPresent(scope: Scope, item: WorkItem, arg: string | undefined): boolean {
  if (!arg) return false
  return itemsIn(scope).some(
    (i) =>
      i.iface === item.iface &&
      isActive(scope, i) &&
      hasContent(acceptedValue(statesOf(scope)[i.id], arg))
  )
}

function project(scope: Scope): Partial<Record<IfaceId, Entries>> {
  const out: Partial<Record<IfaceId, Entries>> = {}
  const at = (iface: IfaceId) => (out[iface] ??= {})
  const room = scope.room
  const applies = (iface: IfaceId) =>
    room ? (room.issues as string[]).includes(iface) : iface === 'additional' || iface === 'piv'
  const states = statesOf(scope)
  const items = itemsIn(scope)

  for (const item of items) {
    const active = isActive(scope, item)
    for (const f of item.fields) {
      const iface = f.iface ?? item.iface
      if (!applies(iface)) continue
      const block = at(iface)
      const guard = () => {
        const source = f.derive?.rule === 'same_as' ? f.derive.arg : undefined
        return entry(0, fallbackPresent(scope, item, source) ? 'guard+source' : 'guard')
      }
      if (!active) {
        if (f.unsetGuard === 0 && !block[f.field]) block[f.field] = guard()
        continue
      }
      const shown = isShown(scope, item, f)
      const value = shown ? acceptedValue(states[item.id], f.field) : undefined
      if (value !== undefined) block[f.field] = entry(value)
      else if (f.unsetGuard === 0) block[f.field] = guard()
      else block[f.field] = entry(undefined, shown ? 'empty' : 'hidden')
    }
    if (item.onField && applies(item.iface)) at(item.iface)[item.onField] = entry(active)
  }

  for (const d of DISCRIMINATORS) {
    if (!applies(d.iface)) continue
    const onIds = d.options.flatMap((o) =>
      o.itemIds.filter((id) => items.some((i) => i.id === id && isActive(scope, i)))
    )
    // A discriminator belonging to the other level (room vs property) is skipped.
    if (!d.options.some((o) => o.itemIds.some((id) => items.some((i) => i.id === id)))) continue
    const chosen = d.options.find((o) => o.itemIds.some((id) => onIds.includes(id)))
    const sig = `on:${[...onIds].sort().join(',')}`
    at(d.iface)[d.field] = entry(chosen ? chosen.value : d.none, sig)
    if (d.gateField) at(d.iface)[d.gateField] = entry(!!chosen, sig)
  }

  if (room) {
    for (const issue of room.issues) {
      for (const f of FINDINGS[issue]) {
        const value = room.findings[issue]?.[f.field]
        if (value !== undefined) at(issue)[f.field] = entry(value)
        else if (f.kind === 'multi') at(issue)[f.field] = entry([], 'empty')
      }
    }
    if (room.issues.includes('damp')) {
      at('damp').walls = entry(dampWalls(scope).map((w) => emitWall(room, w)))
    }
  }
  return out
}

// --- toLegacy ----------------------------------------------------------------

function roomEntries(room: CaptureRoom, index: number): Entries {
  return {
    id: entry(room.id),
    name: entry(room.name),
    room_type: entry(room.room_type ?? 'other'),
    floor_level: entry(room.floor_level),
    display_order: entry(index),
    issues_identified: entry(room.issues),
    findings: entry(room.notes),
    surveyor_notes: entry(room.raw_notes),
    is_completed: entry(true),
  }
}

function emitRoom(scope: Scope, room: CaptureRoom, index: number): LegacyRoom {
  const bag = room.passthrough ?? {}
  const original = asObj(bag.original)
  const row = merge(original, roomEntries(room, index), bag.sigs as Sigs | undefined)
  const originalData = asObj(original?.room_data)
  const data: Obj = clone(originalData ?? {})
  const pristine = (bag.blocks ?? {}) as Partial<Record<string, Sigs>>
  const importedIssues = (bag.issues ?? []) as string[]
  const projected = project(scope)

  for (const issue of ROOM_IFACES) {
    const had = importedIssues.includes(issue)
    if (!room.issues.includes(issue)) {
      if (had) delete data[issue] // issue removed: stop it being priced
      continue
    }
    // A newly added issue starts clean rather than reviving a stale block.
    const base = had ? asObj(data[issue]) : undefined
    const block = merge(base, projected[issue] ?? {}, had ? pristine[issue] : undefined)
    if (base || Object.keys(block).length) data[issue] = block
    else delete data[issue]
  }

  const rh = entry(room.rh_reading)
  if (!original || (bag.rh as string) !== rh.sig) {
    if (rh.v === undefined) delete data.rh_reading
    else data.rh_reading = rh.v
  }
  if (originalData || !original || Object.keys(data).length) row.room_data = data
  return row as unknown as LegacyRoom
}

function siteEntries(c: CaptureV2): Entries {
  const s = c.site
  return {
    inspection_date: entry(s.inspection_date),
    weather_conditions: entry(s.weather),
    temperature_c: entry(s.temperature_c),
    property_type: entry(s.property_type),
    construction_type: entry(s.construction_type),
    approx_build_year: entry(s.approx_build_year),
    flat_floor_number: entry(s.flat_floor_number),
  }
}

function topEntries(c: CaptureV2): Entries {
  return {
    external_inspection: entry(c.external),
    surveyor_additional_comments: entry(c.comments),
    proposal_items: entry(c.proposal_items),
    limitations: entry(c.limitations),
    wizard_step: entry(1),
    wizard_completed: entry(false),
  }
}

function propertyEntries(c: CaptureV2): { additional: Entries; piv: Entries } {
  const projected = project({ capture: c })
  return {
    additional: {
      ...projected.additional,
      distance_from_office: entry(c.travel.distance_from_office),
      num_men_travelling: entry(c.travel.num_men_travelling),
    },
    piv: projected.piv ?? {},
  }
}

function pivActive(c: CaptureV2): boolean {
  const scope = { capture: c }
  return itemsIn(scope).some((i) => i.iface === 'piv' && isActive(scope, i))
}

export function toLegacy(capture: CaptureV2): LegacySurvey {
  const bad = findNonFinite(capture)
  if (bad.length) throw new Error(`Non-finite number at ${bad.join(', ')}`)

  const bag = capture.passthrough ?? {}
  const original = asObj(bag.original)
  const data = merge(original, topEntries(capture), bag.sigs as Sigs | undefined)

  const originalSite = asObj(original?.site_details)
  const site = merge(originalSite, siteEntries(capture), bag.site as Sigs | undefined)
  if (originalSite || Object.keys(site).length) data.site_details = site

  const originalAw = asObj(original?.additional_works)
  const entries = propertyEntries(capture)
  const aw = merge(originalAw, entries.additional, bag.additional as Sigs | undefined)
  const originalPiv = asObj(originalAw?.condensation_piv)
  if (originalPiv || pivActive(capture)) {
    const piv = merge(originalPiv, entries.piv, bag.piv as Sigs | undefined)
    if (originalPiv || Object.keys(piv).length) aw.condensation_piv = piv
  }
  // The deprecated PIV count must not take over when an imported PIV is switched off.
  if (bag.pivOn && !pivActive(capture)) delete aw.piv_count
  if (originalAw || Object.keys(aw).length) data.additional_works = aw

  return {
    survey_data: data as unknown as SurveyWizardData,
    rooms: capture.rooms.map((room, i) => emitRoom({ capture, room }, room, i)),
  }
}

// --- fromLegacy --------------------------------------------------------------

/** The mapping prices these items' quantities even when their onField is false. */
const PRICED_WITHOUT_ON_FIELD = new Set(['timber_decay.joists'])

function importedOn(item: WorkItem, source: Partial<Record<IfaceId, Obj>>): boolean {
  const own = source[item.iface] ?? {}
  const content = () => item.fields.some((f) => hasContent(source[f.iface ?? item.iface]?.[f.field]))
  const uses = (d: Discriminator) => d.options.find((o) => o.itemIds.includes(item.id))
  const d = DISCRIMINATORS.find(uses)
  let selected: boolean | undefined
  if (d) {
    const option = uses(d)!
    const block = source[d.iface] ?? {}
    const value = block[d.field]
    const gate = !d.gateField || block[d.gateField] === true
    if (d.exclusive || option.itemIds.length === 1) selected = gate && value === option.value
    else if (item.pricedWithoutTreatment) return content()
    else selected = value !== undefined && value !== null && value !== d.none
  }
  if (item.onField) {
    if (PRICED_WITHOUT_ON_FIELD.has(item.id) && content()) return true
    return own[item.onField] === true && selected !== false
  }
  if (!d) return content()
  return d.exclusive || uses(d)!.itemIds.length === 1 ? !!selected : !!selected && content()
}

/** Switch on what the mapping would price, and take over its values as the surveyor's. */
function importWork(scope: Scope, source: Partial<Record<IfaceId, Obj>>): string[] {
  const states = statesOf(scope)
  const items = itemsIn(scope).filter(
    (i) => !scope.room || (scope.room.issues as string[]).includes(i.issue)
  )
  const take = (item: WorkItem, on: boolean) => {
    const state: WorkItemState = { on, values: {}, source: {} }
    for (const f of item.fields) {
      const value = source[f.iface ?? item.iface]?.[f.field]
      if (value === undefined || value === null) continue
      state.values[f.field] = clone(value) as FieldValue
      state.source[f.field] = 'surveyor'
    }
    for (const f of item.fields) {
      const when = f.showWhen
      if (!f.pricedWhenHidden || !when || Array.isArray(when.equals) || !hasContent(state.values[f.field])) continue
      state.values[when.field] = when.equals
      state.source[when.field] = 'surveyor'
    }
    if (on || Object.keys(state.values).length) states[item.id] = state
  }
  const derivedOnly = (i: WorkItem) => !!(i.companionOf || i.activeWhenFinding)
  for (const item of items) if (!derivedOnly(item) && importedOn(item, source)) take(item, true)
  for (const item of items) if (derivedOnly(item) && isActive(scope, item)) take(item, false)

  return items
    .filter((i) => isActive(scope, i))
    .flatMap((i) =>
      i.fields
        .filter((f) => f.derive?.kind === 'calculated' && states[i.id]?.values[f.field] === undefined)
        .map((f) => `${i.id}|${f.field}`)
    )
}

function importReading(raw: Obj): CaptureReading {
  const reading: CaptureReading = {
    height_m: 0,
    value: (raw.reading ?? 0) as number,
    location: raw.location as string | undefined,
    depth_mm: raw.depth as number | undefined,
  }
  reading.passthrough = { original: clone(raw) as JsonObject, sigs: sigsOf(readingEntries(reading)) }
  return reading
}

function importWall(room: CaptureRoom, raw: Obj, index: number): CaptureWall {
  const wall: CaptureWall = {
    id: `${room.id}-w${index + 1}`,
    label: (raw.name ?? '') as string,
    length_m: (raw.length ?? 0) as number,
    height_m: (raw.height ?? undefined) as number | undefined,
    affected: ['damp'],
    has_wallpaper: (raw.has_wallpaper ?? false) as boolean,
    radiators: (raw.radiator_count ?? 0) as number,
    sockets: (raw.socket_count ?? 0) as number,
    skirting_length: (raw.skirting_length ?? 0) as number,
    readings: ((raw.moisture_readings ?? []) as Obj[]).map(importReading),
  }
  wall.passthrough = { original: clone(raw) as JsonObject, sigs: sigsOf(wallEntries(room, wall)) }
  return wall
}

export function fromLegacy(survey_data: SurveyWizardData | Obj, rooms: (LegacyRoom | SurveyRoomRow)[]): CaptureV2 {
  const data = (survey_data ?? {}) as Obj
  const sd = asObj(data.site_details) ?? {}
  const aw = asObj(data.additional_works) ?? {}
  const get = <T>(v: unknown, fallback: T) => (v === undefined || v === null ? fallback : (clone(v) as T))

  const capture: CaptureV2 = {
    version: 2,
    site: {
      inspection_date: get(sd.inspection_date, ''),
      weather: get(sd.weather_conditions, '' as CaptureV2['site']['weather']),
      temperature_c: get(sd.temperature_c, 0),
      property_type: get(sd.property_type, '' as CaptureV2['site']['property_type']),
      construction_type: get(sd.construction_type, '' as CaptureV2['site']['construction_type']),
      approx_build_year: get(sd.approx_build_year, ''),
      flat_floor_number: get<string | undefined>(sd.flat_floor_number, undefined),
    },
    external: get(data.external_inspection, clone(EMPTY_EXTERNAL) as unknown as CaptureV2['external']),
    rooms: [],
    property_works: {},
    proposal_items: get(data.proposal_items, []),
    limitations: get(data.limitations, []),
    comments: get<string | undefined>(data.surveyor_additional_comments, undefined),
    travel: {
      distance_from_office: get<number | undefined>(aw.distance_from_office, undefined),
      num_men_travelling: get<number | undefined>(aw.num_men_travelling, undefined),
    },
  }

  capture.rooms = (rooms as unknown as Obj[]).map((row) => {
    const roomData = asObj(row.room_data) ?? {}
    const room: CaptureRoom = {
      id: row.id as string,
      name: get(row.name, ''),
      room_type: get<CaptureRoom['room_type']>(row.room_type, undefined),
      floor_level: get(row.floor_level, '' as CaptureRoom['floor_level']),
      shape: {},
      walls: [],
      rh_reading: get<number | undefined>(roomData.rh_reading, undefined),
      issues: get<IssueType[]>(row.issues_identified, []),
      findings: {},
      work: {},
      notes: get<string | undefined>(row.findings, undefined),
      raw_notes: get<string | undefined>(row.surveyor_notes, undefined),
    }
    for (const issue of room.issues) {
      const block = asObj(roomData[issue]) ?? {}
      const findings: IssueFindings = {}
      for (const f of FINDINGS[issue] ?? []) {
        const value = block[f.field]
        if (value !== undefined && value !== null) findings[f.field] = clone(value) as IssueFindings[string]
      }
      if (Object.keys(findings).length) room.findings[issue] = findings
    }
    const damp = room.issues.includes('damp') ? asObj(roomData.damp) : undefined
    room.walls = ((damp?.walls ?? []) as Obj[]).map((w, i) => importWall(room, w, i))
    return room
  })

  capture.rooms.forEach((room, i) => {
    const row = (rooms as unknown as Obj[])[i]
    const roomData = asObj(row.room_data) ?? {}
    const scope = { capture, room }
    const source: Partial<Record<IfaceId, Obj>> = {}
    for (const issue of room.issues) source[issue] = asObj(roomData[issue]) ?? {}
    const frozen = importWork(scope, source)
    const projected = project(scope)
    room.passthrough = {
      original: clone(row) as JsonObject,
      sigs: sigsOf(roomEntries(room, i)),
      issues: [...room.issues],
      blocks: Object.fromEntries(room.issues.map((s) => [s, sigsOf(projected[s] ?? {})])),
      rh: stable(room.rh_reading),
      frozen,
    }
  })

  const frozen = importWork({ capture }, { additional: aw, piv: asObj(aw.condensation_piv) ?? {} })
  const entries = propertyEntries(capture)
  capture.passthrough = {
    original: clone(data) as JsonObject,
    sigs: sigsOf(topEntries(capture)),
    site: sigsOf(siteEntries(capture)),
    additional: sigsOf(entries.additional),
    piv: sigsOf(entries.piv),
    pivOn: pivActive(capture),
    frozen,
  }
  return capture
}

