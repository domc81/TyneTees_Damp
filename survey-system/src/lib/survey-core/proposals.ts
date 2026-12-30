// Changes suggested from speech or a photo. Nothing here reaches a capture until
// the surveyor accepts it (applyProposal).

import type { IssueType } from '../../types/survey-wizard.types'
import { isActive, statesOf, wallHeight, type Scope, scopeFor } from './active'
import { CATALOGUE, DISCRIMINATORS, FINDINGS, getItem, itemsForIssue, propertyItems } from './catalogue'
import type { FindingField, WorkField, WorkItem } from './catalogue/types'
import { applyDerivations } from './derive'
import { wallIssues } from './rooms'
import type { CaptureReading, CaptureRoom, CaptureV2, CaptureWall, FieldValue } from './types'
import { clone, round4, stable } from './util'
import { describeValue, describeWorks, setItemWalls, setSourcedValue, switchItem } from './works'

export type ProposalChange =
  | { kind: 'reading'; roomId: string; wallId: string; height_m: number; value: number } // % WME
  | { kind: 'wall_issue'; roomId: string; wallId: string; issue: IssueType } // this wall is affected
  | { kind: 'finding'; roomId: string; issue: IssueType; field: string; value: string | number | boolean | string[] }
  | { kind: 'work'; roomId?: string; itemId: string; wallIds?: string[]; values: Record<string, FieldValue> } // roomId absent = whole property
  | { kind: 'note'; roomId?: string; text: string } // roomId absent = survey comments

export type Proposal = ProposalChange & { quote: string } // the surveyor's own words that produced it

export interface ProposalText {
  overline: string // what it changes: "Front wall", "Damp", "Works · Damp", "Notes"
  title: string
  value?: { value: string; unit?: string }
  detail?: string
  issue?: IssueType
  replaces?: string // what it would overwrite, in words
}

export interface ExtractContext {
  roomId?: string
  prompt: string
}

const ISSUES: IssueType[] = ['damp', 'condensation', 'timber_decay', 'woodworm']
const ISSUE_NAMES: Record<IssueType, string> = {
  damp: 'Damp',
  condensation: 'Condensation',
  timber_decay: 'Timber decay',
  woodworm: 'Woodworm',
}
const MAX_PROPOSALS = 25
const MAX_TEXT = 2000
const MAX_NOTE = 4000 // a whole recording
const ALREADY = 'already recorded'

// --- Limits ------------------------------------------------------------------

const UNIT_MAX: Record<string, number> = { m: 500, 'm²': 5000, 'm³': 500, hours: 500, '%': 100, '% RH': 100 }

/** The SAME limits for typed and proposed numbers. */
export function fieldRange(field: WorkField | FindingField): { min: number; max: number } {
  const counted = field.kind === 'count' || field.kind === 'joists' || field.kind === 'ducting'
  return {
    min: ('min' in field ? field.min : undefined) ?? 0,
    max: field.max ?? (counted ? 1000 : UNIT_MAX[field.unit ?? ''] ?? 100000),
  }
}

// --- Validation --------------------------------------------------------------

type Raw = Record<string, unknown>
class Reject extends Error {}
const reject = (reason: string): never => {
  throw new Reject(reason)
}

const isObject = (v: unknown): v is Raw => !!v && typeof v === 'object' && !Array.isArray(v)
/** Own properties only, so a "__proto__" in model output means nothing. */
const own = (o: Raw, key: string): unknown => (Object.prototype.hasOwnProperty.call(o, key) ? o[key] : undefined)
const text = (v: unknown): v is string => typeof v === 'string'

function within(v: unknown, min: number, max: number, what: string): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return reject(`${what}: not a number`)
  if (v < min || v > max) return reject(`${what}: out of range`)
  return v
}

function whole(v: unknown, min: number, max: number, what: string): number {
  const n = within(v, min, max, what)
  return Number.isInteger(n) ? n : reject(`${what}: not a whole number`)
}

function option(v: unknown, field: WorkField | FindingField, what: string): string {
  if (!text(v) || !field.options?.some((o) => o.value === v)) return reject(`${what}: not one of the choices`)
  if (field.unsupportedOptions?.some((o) => o.value === v)) return reject(`${what}: choice not supported`)
  return v
}

function list(v: unknown, what: string): unknown[] {
  return Array.isArray(v) && v.length > 0 && v.length <= 50 ? v : reject(`${what}: not a list`)
}

function workValue(field: WorkField, v: unknown): FieldValue {
  const what = field.field
  const { min, max } = fieldRange(field)
  switch (field.kind) {
    case 'number':
      return within(v, min, max, what)
    case 'count':
      return whole(v, min, max, what)
    case 'choice':
      return option(v, field, what)
    case 'boolean':
      return typeof v === 'boolean' ? v : reject(`${what}: not yes or no`)
    case 'lengths': {
      const each = fieldRange({ ...field, kind: 'number' })
      return list(v, what).map((n) => within(n, each.min, each.max, what))
    }
    case 'joists': {
      const length = fieldRange({ ...field, kind: 'number', unit: 'm' })
      return list(v, what).map((row) => {
        if (!isObject(row)) return reject(`${what}: bad row`)
        return {
          size: option(own(row, 'size'), field, what),
          quantity: whole(own(row, 'quantity'), 0, fieldRange(field).max, what),
          length: within(own(row, 'length'), 0, length.max, what),
        }
      })
    }
    case 'ducting':
      return list(v, what).map((row) => {
        if (!isObject(row)) return reject(`${what}: bad row`)
        return {
          type: option(own(row, 'type'), field, what) as never,
          count: whole(own(row, 'count'), 0, fieldRange(field).max, what),
        }
      })
  }
}

function findingValue(field: FindingField, v: unknown): string | number | boolean | string[] {
  const what = field.field
  switch (field.kind) {
    case 'choice':
      return option(v, field, what)
    case 'multi':
      return Array.from(new Set(list(v, what).map((o) => option(o, field, what))))
    case 'boolean':
      return typeof v === 'boolean' ? v : reject(`${what}: not yes or no`)
    case 'number': {
      const { min, max } = fieldRange(field)
      return within(v, min, max, what)
    }
  }
}

const words = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `

const wallOf = (room: CaptureRoom, id: unknown): CaptureWall =>
  room.walls.find((w) => w.id === id) ?? reject('unknown wall')

const issueOf = (v: unknown): IssueType => ISSUES.find((i) => i === v) ?? reject('unknown issue')

const noteHeld = (existing: string | undefined, added: string) =>
  words(existing ?? '').includes(words(added))

/** A clean proposal built from known keys only, or a thrown Reject. */
function checkOne(capture: CaptureV2, roomId: string | undefined, raw: unknown, transcript?: string): Proposal {
  if (!isObject(raw)) return reject('not a proposal')
  const kind = own(raw, 'kind')
  const named = own(raw, 'roomId')
  if (named !== undefined && named !== null && named !== roomId) return reject('another room')
  const room = roomId === undefined ? undefined : capture.rooms.find((r) => r.id === roomId)
  if (roomId !== undefined && !room) return reject('room not found')

  const rawQuote = own(raw, 'quote')
  const quote = text(rawQuote) ? rawQuote.trim().slice(0, 500) : ''
  if (transcript !== undefined) {
    if (words(quote).trim() === '' || !words(transcript).includes(words(quote))) {
      return reject('quote not in what was said')
    }
  }
  const inRoom = (): CaptureRoom => room ?? reject('needs a room')

  switch (kind) {
    case 'reading': {
      const r = inRoom()
      const wall = wallOf(r, own(raw, 'wallId'))
      const value = within(own(raw, 'value'), 0, 100, 'reading')
      const height_m = round4(within(own(raw, 'height_m'), 0, wallHeight(r, wall) || 10, 'height'))
      if (wall.readings.some((x) => x.height_m === height_m && x.value === value)) return reject(ALREADY)
      return { kind, roomId: r.id, wallId: wall.id, height_m, value, quote }
    }
    case 'wall_issue': {
      const r = inRoom()
      const wall = wallOf(r, own(raw, 'wallId'))
      const issue = issueOf(own(raw, 'issue'))
      if (wallIssues(r, wall).includes(issue)) return reject(ALREADY)
      return { kind, roomId: r.id, wallId: wall.id, issue, quote }
    }
    case 'finding': {
      const r = inRoom()
      const issue = issueOf(own(raw, 'issue'))
      const field = FINDINGS[issue].find((f) => f.field === own(raw, 'field')) ?? reject('unknown field')
      const value = findingValue(field, own(raw, 'value'))
      if (r.issues.includes(issue) && stable(r.findings[issue]?.[field.field]) === stable(value)) {
        return reject(ALREADY)
      }
      return { kind, roomId: r.id, issue, field: field.field, value, quote }
    }
    case 'work':
      return checkWorkProposal({ capture, room }, raw, quote)
    case 'note': {
      const said = own(raw, 'text')
      if (!text(said) || !said.trim()) return reject('empty note')
      if (said.length > MAX_NOTE) return reject('note too long')
      if (noteHeld(room ? room.notes : capture.comments, said)) return reject(ALREADY)
      return { kind, ...(room ? { roomId: room.id } : {}), text: said.trim(), quote }
    }
    default:
      return reject('unknown kind')
  }
}

const hasSwitch = (item: WorkItem) => !item.companionOf && !item.activeWhenFinding

function checkWorkProposal(scope: Scope, raw: Raw, quote: string): Proposal {
  const { room } = scope
  const item = CATALOGUE.find((i) => i.id === own(raw, 'itemId')) ?? reject('unknown work item')
  if ((item.issue === 'property') === !!room) return reject('wrong level for this item')
  const active = isActive(scope, item)
  if (!hasSwitch(item) && !active) return reject('only applies alongside other work')

  let wallIds: string[] | undefined
  const rawWalls = own(raw, 'wallIds')
  if (rawWalls !== undefined && rawWalls !== null) {
    if (!Array.isArray(rawWalls)) return reject('walls not a list')
    const ids = rawWalls.map((id) => (room ? wallOf(room, id).id : reject('unknown wall')))
    if (ids.length && item.scope === 'walls' && !item.companionOf) wallIds = Array.from(new Set(ids))
  }

  const rawValues = own(raw, 'values') ?? {}
  if (!isObject(rawValues)) return reject('values not an object')
  const values: Record<string, FieldValue> = {}
  for (const key of Object.keys(rawValues)) {
    const field = item.fields.find((f) => f.field === key) ?? reject('unknown field')
    values[field.field] = workValue(field, rawValues[key])
  }

  const state = statesOf(scope)[item.id]
  const held =
    active &&
    (wallIds ?? []).every((id) => state?.wall_ids?.includes(id)) &&
    Object.entries(values).every(
      ([k, v]) => state?.source[k] !== 'suggested' && stable(state?.values[k]) === stable(v)
    )
  if (held) return reject(ALREADY)

  return {
    kind: 'work',
    ...(room ? { roomId: room.id } : {}),
    itemId: item.id,
    ...(wallIds ? { wallIds } : {}),
    values,
    quote,
  }
}

export function checkProposals(
  capture: CaptureV2,
  roomId: string | undefined,
  raw: unknown[],
  transcript?: string
): { proposals: Proposal[]; rejected: { reason: string; raw: unknown }[] } {
  const proposals: Proposal[] = []
  const rejected: { reason: string; raw: unknown }[] = []
  const seen = new Set<string>()
  // Calculated values must be present before asking whether something is already recorded.
  const current = applyDerivations(capture).capture
  for (const entry of Array.isArray(raw) ? raw : []) {
    try {
      const proposal = checkOne(current, roomId, entry, transcript)
      const key = stable({ ...proposal, quote: undefined })
      if (seen.has(key)) reject('duplicate')
      if (proposals.length >= MAX_PROPOSALS) reject('too many')
      seen.add(key)
      proposals.push(proposal)
    } catch (err) {
      rejected.push({ reason: err instanceof Reject ? err.message : 'unreadable', raw: entry })
    }
  }
  return { proposals, rejected }
}

// --- Applying ----------------------------------------------------------------

const append = (existing: string | undefined, added: string) =>
  existing?.trim() ? `${existing.trimEnd()}\n${added}` : added

/** null = no longer valid; already recorded returns the capture unchanged. */
export function applyProposal(capture: CaptureV2, p: Proposal): CaptureV2 | null {
  const { proposals, rejected } = checkProposals(capture, p.roomId, [p])
  const checked = proposals[0]
  if (!checked) return rejected[0]?.reason === ALREADY ? capture : null

  if (checked.kind === 'work') return applyWork(capture, checked)

  const next = clone(capture)
  const room = next.rooms.find((r) => r.id === checked.roomId)
  if (checked.kind === 'note') {
    if (room) {
      room.notes = append(room.notes, checked.text)
      room.raw_notes = append(room.raw_notes, checked.text)
    } else {
      next.comments = append(next.comments, checked.text)
    }
    return next
  }
  if (!room) return null
  const turnOn = (issue: IssueType) => {
    if (!room.issues.includes(issue)) room.issues.push(issue)
  }

  if (checked.kind === 'reading') {
    const reading: CaptureReading = { height_m: checked.height_m, value: checked.value, source: 'ai' }
    room.walls.find((w) => w.id === checked.wallId)!.readings.push(reading)
    return next
  }
  if (checked.kind === 'wall_issue') {
    turnOn(checked.issue)
    const wall = room.walls.find((w) => w.id === checked.wallId)!
    if (!wall.affected.includes(checked.issue)) wall.affected.push(checked.issue)
    room.ai = { ...room.ai, [`wall:${wall.id}:${checked.issue}`]: true }
  } else {
    turnOn(checked.issue)
    room.findings[checked.issue] = { ...room.findings[checked.issue], [checked.field]: checked.value }
    room.ai = { ...room.ai, [`finding:${checked.issue}.${checked.field}`]: clone(checked.value) }
  }
  return applyDerivations(next).capture
}

function applyWork(capture: CaptureV2, p: Extract<Proposal, { kind: 'work' }>): CaptureV2 {
  const item = getItem(p.itemId)!
  const ref = { roomId: p.roomId, itemId: item.id }
  let next = clone(capture)
  const roomIn = (c: CaptureV2) => c.rooms.find((r) => r.id === p.roomId)
  const room = roomIn(next)
  if (room && item.issue !== 'property' && !room.issues.includes(item.issue)) room.issues.push(item.issue)
  if (hasSwitch(item)) next = switchItem(next, ref, true).capture
  if (p.wallIds) {
    const existing = roomIn(next)?.work[item.id]?.wall_ids ?? []
    next = setItemWalls(next, ref, [...existing, ...p.wallIds])
  }
  for (const [field, value] of Object.entries(p.values)) {
    const state = statesOf(scopeFor(next, p.roomId)!)[item.id]
    // Left calculated so it keeps following the measurements.
    if (state?.source[field] === 'calculated' && stable(state.values[field]) === stable(value)) continue
    next = setSourcedValue(next, { ...ref, field }, value, 'ai')
  }
  return applyDerivations(next).capture
}

// --- In words ----------------------------------------------------------------

const wallName = (wall: CaptureWall | undefined) => {
  const label = wall?.label.trim() ?? ''
  if (!label) return 'Wall'
  return /wall/i.test(label) ? label : `${label} wall`
}

const question = (label: string) => label.replace(/\?$/, '')

function findingWords(field: FindingField, value: unknown): string {
  const name = (v: unknown) => field.options?.find((o) => o.value === v)?.label ?? String(v)
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) return value.map(name).join(', ')
  if (typeof value === 'number') return field.unit ? `${value} ${field.unit}` : String(value)
  return name(value)
}

function valueWords(field: WorkField, value: FieldValue): string {
  if (field.kind === 'boolean') return value ? question(field.label) : `${question(field.label)}: No`
  const said = describeValue(field, value)
  if (field.field === 'membrane_height') return `${said} high`
  if (field.kind === 'choice') return said
  return `${field.label}: ${said}`
}

export function describeProposal(capture: CaptureV2, p: Proposal): ProposalText {
  const room = capture.rooms.find((r) => r.id === p.roomId)
  const wall = (id: string) => room?.walls.find((w) => w.id === id)

  switch (p.kind) {
    case 'reading':
      return {
        overline: wallName(wall(p.wallId)),
        title: 'Moisture reading',
        value: { value: String(p.value), unit: '% WME' },
        detail: `${p.height_m} m up the wall`,
        issue: 'damp',
      }
    case 'wall_issue':
      return {
        overline: wallName(wall(p.wallId)),
        title: `Affected by ${ISSUE_NAMES[p.issue].toLowerCase()}`,
        issue: p.issue,
      }
    case 'finding': {
      const field = FINDINGS[p.issue].find((f) => f.field === p.field)
      const before = room?.findings[p.issue]?.[p.field]
      return {
        overline: ISSUE_NAMES[p.issue],
        title: field ? question(field.label) : p.field,
        detail: field ? findingWords(field, p.value) : String(p.value),
        issue: p.issue,
        ...(field && before !== undefined && stable(before) !== stable(p.value)
          ? { replaces: `Now: ${findingWords(field, before)}` }
          : {}),
      }
    }
    case 'work': {
      const item = getItem(p.itemId)
      const scope = scopeFor(capture, p.roomId)
      const state = scope ? statesOf(scope)[p.itemId] : undefined
      const issue = item && item.issue !== 'property' ? item.issue : undefined
      const detail = (p.wallIds ?? []).map((id) => wallName(wall(id)))
      const replaces: string[] = []
      for (const [key, value] of Object.entries(p.values)) {
        const field = item?.fields.find((f) => f.field === key)
        if (!field) continue
        detail.push(valueWords(field, value))
        const before = state?.values[key]
        if (before !== undefined && state?.source[key] !== 'suggested' && stable(before) !== stable(value)) {
          replaces.push(`Now: ${valueWords(field, before)}`)
        }
      }
      for (const d of DISCRIMINATORS) {
        if (!d.exclusive || !scope || !d.options.some((o) => o.itemIds.includes(p.itemId))) continue
        for (const id of d.options.filter((o) => !o.itemIds.includes(p.itemId)).flatMap((o) => o.itemIds)) {
          if (statesOf(scope)[id]?.on) replaces.push(`Switches off ${getItem(id)?.label.toLowerCase() ?? id}`)
        }
      }
      return {
        overline: `Works · ${issue ? ISSUE_NAMES[issue] : 'Whole property'}`,
        title: item?.label ?? p.itemId,
        ...(detail.length ? { detail: detail.join(' · ') } : {}),
        ...(issue ? { issue } : {}),
        ...(replaces.length ? { replaces: replaces.join('. ') } : {}),
      }
    }
    case 'note':
      return { overline: 'Notes', title: room ? `Note for ${room.name}` : 'Survey comment', detail: p.text }
  }
}

// --- Text for the model ------------------------------------------------------

const MENTIONS: Record<IssueType, RegExp> = {
  damp: /\b(damp|moisture|reading|salt|dpc|membrane|tank|inject|plaster|tide ?mark|penetrating|rising)/i,
  condensation: /\b(condensation|mould|mold|humid|ventilat|fan|extractor|piv\b|black spot)/i,
  timber_decay: /\b(rot\b|rott|timber|joist|floorboard|decay|fung)/i,
  woodworm: /\b(wood ?worm|beetle|flight hole|infest)/i,
}

const short = (s: string, max: number) => (s.length > max ? `${s.slice(0, max)}…` : s)
const metres = (n: number | undefined) => (n === undefined ? '?' : String(round4(n)))

const choices = (field: WorkField | FindingField) =>
  (field.options ?? [])
    .filter((o) => !field.unsupportedOptions?.some((u) => u.value === o.value))
    .map((o) => (o.label.toLowerCase() === o.value ? o.value : `${o.value} (${o.label})`))
    .join('|')

function shape(field: WorkField | FindingField): string {
  switch (field.kind) {
    case 'choice':
      return choices(field)
    case 'multi':
      return `list of ${choices(field)}`
    case 'boolean':
      return 'true|false'
    case 'lengths':
      return `list of numbers, ${field.unit ?? 'm'}`
    case 'joists':
      return `list of {size: ${choices(field)}, quantity, length in m}`
    case 'ducting':
      return `list of {type: ${choices(field)}, count}`
    default:
      return field.unit ?? field.kind
  }
}

const fieldLine = (f: WorkField | FindingField) => `${f.field} [${f.label}]: ${shape(f)}`
const itemLine = (i: WorkItem) => `${i.id} | ${i.label} | ${i.scope} | ${i.fields.map(fieldLine).join('; ')}`

const stored = (values: Record<string, unknown>) =>
  Object.entries(values)
    .map(([k, v]) => `${k}=${JSON.stringify(v)}`)
    .join(' ')

export function extractContext(capture: CaptureV2, roomId: string | undefined, transcript: string): string {
  const current = applyDerivations(capture).capture
  const scope = scopeFor(current, roomId)
  if (!scope) return ''
  const room = scope.room
  const offered = (items: WorkItem[]) => items.filter((i) => hasSwitch(i) || isActive(scope, i))
  const on = Object.entries(statesOf(scope)).filter(([id]) => {
    const item = getItem(id)
    return !!item && isActive(scope, item)
  })
  const working = on.map(
    ([id, s]) => `${id}${s.wall_ids?.length ? ` walls=${s.wall_ids.join(',')}` : ''} ${stored(s.values)}`.trim()
  )

  if (!room) {
    return [
      'Whole property. Only kind "work" applies.',
      `Work already on: ${working.join('; ') || 'none'}`,
      'Work items (itemId | label | scope | field [label]: options or unit):',
      ...offered(propertyItems()).map(itemLine),
    ].join('\n')
  }

  const mentioned = ISSUES.filter((i) => room.issues.includes(i) || MENTIONS[i].test(transcript))
  const relevant = mentioned.length ? mentioned : ISSUES
  const recorded = [
    ...room.walls.flatMap((w) => w.readings.map((r) => `reading ${w.id} ${r.height_m} m = ${r.value}`)),
    ...room.walls.flatMap((w) => wallIssues(room, w).map((i) => `wall ${w.id} affected by ${i}`)),
    ...ISSUES.flatMap((i) =>
      Object.entries(room.findings[i] ?? {}).map(([k, v]) => `finding ${i}.${k}=${JSON.stringify(v)}`)
    ),
  ]
  return [
    `Room: ${room.name}, height ${metres(room.shape.height_m)} m`,
    'Walls (wallId | name | length m | height m):',
    ...room.walls.map((w) => `${w.id} | ${w.label} | ${metres(w.length_m)} | ${metres(wallHeight(room, w))}`),
    `Issues on: ${room.issues.join(', ') || 'none'}`,
    `Work already on: ${working.join('; ') || 'none'}`,
    `Already recorded: ${recorded.join('; ') || 'nothing'}`,
    ...relevant.flatMap((issue) => [
      `Issue "${issue}" findings (kind finding):`,
      ...FINDINGS[issue].map(fieldLine),
      `Issue "${issue}" work items (kind work; itemId | label | scope | field [label]: options or unit):`,
      ...offered(itemsForIssue(issue)).map(itemLine),
    ]),
  ].join('\n')
}

/** No customer name or address: rooms, findings, readings and work only. */
export function reviewSummary(capture: CaptureV2): string {
  const current = applyDerivations(capture).capture
  const works = describeWorks(current)
  const workLines = (roomId?: string) =>
    (works.find((g) => g.roomId === roomId)?.lines ?? []).map(
      (l) => `  Work: ${l.label}${l.detail ? ` - ${l.detail}` : ''}`
    )
  const rooms = current.rooms.flatMap((room) => [
    `Room "${room.name}": ${metres(room.shape.length_m)} x ${metres(room.shape.width_m)} x ${metres(room.shape.height_m)} m. Issues: ${room.issues.map((i) => ISSUE_NAMES[i]).join(', ') || 'none'}`,
    ...room.walls.flatMap((w) => {
      const marks = wallIssues(room, w).map((i) => ISSUE_NAMES[i])
      const readings = w.readings.map((r) => `${r.value}% at ${r.height_m} m`)
      if (!marks.length && !readings.length) return []
      return [
        `  ${wallName(w)} (${metres(w.length_m)} m)${marks.length ? `, affected: ${marks.join(', ')}` : ''}${readings.length ? `, readings: ${readings.join(', ')}` : ''}`,
      ]
    }),
    ...room.issues.flatMap((issue) =>
      FINDINGS[issue].flatMap((f) => {
        const value = room.findings[issue]?.[f.field]
        return value === undefined ? [] : [`  ${ISSUE_NAMES[issue]}: ${question(f.label)}: ${findingWords(f, value)}`]
      })
    ),
    ...workLines(room.id),
  ])
  const property = workLines(undefined)
  return [
    ...(rooms.length ? rooms : ['No rooms.']),
    ...(property.length ? ['Whole property:', ...property] : []),
    ...(current.limitations.length ? [`Limitations: ${short(current.limitations.join('; '), MAX_TEXT)}`] : []),
    ...(current.comments ? [`Comments: ${short(current.comments, MAX_TEXT)}`] : []),
  ].join('\n')
}
