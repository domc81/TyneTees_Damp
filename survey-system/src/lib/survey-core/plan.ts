// Room plan as a standalone SVG string. Pure string building, no DOM.
// The customer variant must never contain a measurement (see `clean`).

import type { IssueType } from '../../types/survey-wizard.types'
import { CATALOGUE, getItem, type WorkItem } from './catalogue'
import type { CaptureRoom, CaptureV2, CaptureWall } from './types'

export interface PlanOptions {
  variant?: 'internal' | 'customer'
}

const ISSUES: Record<IssueType, { label: string; colour: string; dash: string }> = {
  damp: { label: 'Damp', colour: '#1d4ed8', dash: '14 6' },
  condensation: { label: 'Condensation', colour: '#0e7490', dash: '3 5' },
  timber_decay: { label: 'Timber decay', colour: '#b45309', dash: '14 5 3 5' },
  woodworm: { label: 'Woodworm', colour: '#b91c1c', dash: '8 4' },
}
const INK = '#111827'
const MUTED = '#6b7280'
const SIDES = ['Front', 'Right', 'Rear', 'Left']

const MAX_DRAW = 360 // px for the longest dimension in the capture
const BLOCK_W = 620
const PAD = 40
const LINE_H = 16
const DEFAULT_LENGTH = 4
const DEFAULT_WIDTH = 3

const NUMBER = '\\d+(?:[.,]\\d+)?'
const UNITS = 'mm|cm|m²|m2|m3|metres?|meters?|mtrs?|sq\\.?\\s*m|ft|feet|foot|inches|inch|m'
const WITH_UNIT = new RegExp(`${NUMBER}(?:\\s*(?:x|×|by)\\s*${NUMBER})*\\s*(?:${UNITS})(?![a-z])`, 'gi')
const DIMENSIONS = new RegExp(`${NUMBER}(?:\\s*(?:x|×|by)\\s*${NUMBER})+`, 'gi')
const FEET_MARKS = /\d+(?:[.,]\d+)?\s*['′’"″”]/g

/** XML-safe plain text; in customer mode also free of anything reading as a measurement. */
function clean(raw: unknown, customer: boolean, fallback: string): string {
  let text = String(raw ?? '')
    .slice(0, 80)
    .replace(/[\u0000-\u001f\u007f-\u009f\ufffe\uffff]+/g, ' ')
    .replace(/[\ud800-\udbff](?![\udc00-\udfff])/g, '')
    .replace(/(^|[^\ud800-\udbff])[\udc00-\udfff]/g, '$1')
  if (customer) {
    text = text
      .replace(WITH_UNIT, '')
      .replace(DIMENSIONS, '')
      .replace(FEET_MARKS, '')
      // Backstop for things like "Bedroom 2 mezzanine".
      .replace(/(\d)\s*(?=m)/gi, '$1 - ')
  }
  return text.replace(/\s+/g, ' ').trim() || fallback
}

function esc(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const num = (v: number | undefined): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 1000 ? v : undefined

const px = (v: number): string => String(Math.round(v * 10) / 10)

const fixed = (v: number): string => v.toFixed(2)

function text(x: number, y: number, content: string, attrs = ''): string {
  return `<text x="${px(x)}" y="${px(y)}" ${attrs || `fill="${INK}"`}>${esc(content)}</text>`
}

function wrap(line: string, width = 88): string[] {
  const out: string[] = []
  let current = ''
  for (const word of line.split(' ')) {
    if (current && current.length + word.length + 1 > width) {
      out.push(current)
      current = word
    } else {
      current = current ? `${current} ${word}` : word
    }
  }
  if (current) out.push(current)
  return out
}

/** Rectangle sides in metres: `across` = Front/Rear, `down` = Right/Left. */
function roomSize(room: CaptureRoom): { across: number; down: number } {
  const length = num(room.shape?.length_m)
  const width = num(room.shape?.width_m)
  const wall = (i: number) => num(room.walls?.[i]?.length_m)
  const front = wall(0) ?? wall(2)
  const side = wall(1) ?? wall(3)
  // Lay the room out so the front wall runs along whichever dimension it matches.
  const swapped =
    front !== undefined &&
    length !== undefined &&
    width !== undefined &&
    Math.abs(front - width) < Math.abs(front - length)
  return {
    across: (swapped ? width : length) ?? front ?? DEFAULT_LENGTH,
    down: (swapped ? length : width) ?? side ?? DEFAULT_WIDTH,
  }
}

const shortLabel = (item: WorkItem): string => item.label.replace(/\s*\([^)]*\)/g, '')

function isActive(room: CaptureRoom, item: WorkItem): boolean {
  if (item.companionOf) {
    // No switch of its own: show it only once it holds an accepted quantity, so a
    // plan never shows work that will not be priced.
    const state = room.work?.[item.id]
    const accepted = item.fields.some((f) => state?.values?.[f.field] && state.source?.[f.field] !== 'suggested')
    return accepted && item.companionOf.some((id) => room.work?.[id]?.on)
  }
  const finding = item.activeWhenFinding
  if (finding && item.issue !== 'property') {
    if (room.findings?.[item.issue]?.[finding.field] === finding.equals) return true
  }
  return Boolean(room.work?.[item.id]?.on)
}

function wallIdsFor(room: CaptureRoom, item: WorkItem): string[] {
  const owners = item.companionOf ?? [item.id]
  return owners.reduce<string[]>((ids, id) => {
    const state = room.work?.[id]
    return state?.on ? ids.concat(state.wall_ids ?? []) : ids
  }, [])
}

/** Items listed against a wall: companions only where their parents are wall items. */
function treatments(room: CaptureRoom, wallId: string): string[] {
  return CATALOGUE.filter(
    (item) => item.scope === 'walls' && isActive(room, item) && wallIdsFor(room, item).includes(wallId)
  ).map(shortLabel)
}

function otherWork(room: CaptureRoom): string[] {
  return Object.keys(room.work ?? {})
    .concat(CATALOGUE.filter((i) => i.activeWhenFinding).map((i) => i.id))
    .filter((id, i, all) => all.indexOf(id) === i)
    .map((id) => getItem(id))
    .filter((item): item is WorkItem => !!item && item.scope !== 'walls' && isActive(room, item))
    .map(shortLabel)
}

interface Segment {
  x1: number
  y1: number
  x2: number
  y2: number
  keyX: number
  keyY: number
}

function wallLine(wall: CaptureWall, id: string, s: Segment): string {
  const issues = (wall.affected ?? []).filter((i) => ISSUES[i])
  const first = issues.length ? ISSUES[issues[0]] : undefined
  const classes = ['wall'].concat(issues.map((i) => `issue-${i}`)).join(' ')
  return (
    `<line class="${classes}" data-wall-id="${esc(id)}" x1="${px(s.x1)}" y1="${px(s.y1)}" ` +
    `x2="${px(s.x2)}" y2="${px(s.y2)}" stroke="${first ? first.colour : INK}" ` +
    `stroke-width="${first ? 7 : 3}"${first ? ` stroke-dasharray="${first.dash}"` : ''}/>`
  )
}

function renderRoom(
  room: CaptureRoom,
  roomIndex: number,
  scale: number,
  customer: boolean
): { body: string; height: number } {
  const out: string[] = []
  const walls = room.walls ?? []
  const size = roomSize(room)
  const w = size.across * scale
  const h = size.down * scale
  const left = PAD
  const top = 56

  out.push(text(PAD, 20, clean(room.name, customer, 'Room'), `font-size="17" font-weight="bold" fill="${INK}"`))
  if (!customer) {
    const height = num(room.shape?.height_m)
    const known = num(room.shape?.length_m) && num(room.shape?.width_m)
    out.push(
      text(
        PAD,
        38,
        `${fixed(size.across)} m x ${fixed(size.down)} m${known ? '' : ' (estimated shape)'}` +
          (height ? `, height ${fixed(height)} m` : '') +
          `, floor ${fixed(size.across * size.down)} m²`,
        `fill="${MUTED}"`
      )
    )
  }

  out.push(
    `<rect x="${px(left)}" y="${px(top)}" width="${px(w)}" height="${px(h)}" fill="#f9fafb" ` +
      `stroke="#d1d5db" stroke-width="1"/>`
  )

  const sides: Segment[] = [
    { x1: left, y1: top + h, x2: left + w, y2: top + h, keyX: left + w / 2, keyY: top + h - 14 },
    { x1: left + w, y1: top + h, x2: left + w, y2: top, keyX: left + w - 13, keyY: top + h / 2 },
    { x1: left + w, y1: top, x2: left, y2: top, keyX: left + w / 2, keyY: top + 18 },
    { x1: left, y1: top, x2: left, y2: top + h, keyX: left + 13, keyY: top + h / 2 },
  ]

  // A customer-facing id must not read as a measurement either.
  const ids = walls.map((wall, i) => {
    const id = String(wall.id).replace(/[\u0000-\u001f\u007f-\u009f\ud800-\udfff\ufffe\uffff]/g, '')
    return customer && /\d\s*m/i.test(id) ? `r${roomIndex + 1}-w${i + 1}` : id
  })

  let y = top + h + 24
  walls.forEach((wall, i) => {
    let segment: Segment
    if (i < 4) {
      segment = sides[i]
    } else {
      const length = (num(wall.length_m) ?? 1) * scale
      segment = { x1: left + 24, y1: y, x2: left + 24 + length, y2: y, keyX: left + 8, keyY: y }
      y += 22
    }
    out.push(wallLine(wall, ids[i], segment))
    out.push(text(segment.keyX, segment.keyY + 4, String(i + 1), `text-anchor="middle" font-weight="bold" fill="${INK}"`))
  })

  if (!walls.length) {
    out.push(text(left + 8, top + 22, 'No walls recorded for this room', `fill="${MUTED}"`))
  }

  const lines: string[] = []
  walls.forEach((wall, i) => {
    const name = clean(wall.label, customer, i < 4 ? SIDES[i] : 'Wall')
    const parts: string[] = []
    if (!customer) {
      const length = num(wall.length_m)
      const height = num(wall.height_m) ?? num(room.shape?.height_m)
      if (length) {
        parts.push(
          height
            ? `${fixed(length)} m long x ${fixed(height)} m high (${fixed(length * height)} m²)`
            : `${fixed(length)} m long`
        )
      }
    }
    const issues = (wall.affected ?? []).filter((x) => ISSUES[x]).map((x) => ISSUES[x].label)
    if (issues.length) parts.push(`Affected: ${issues.join(', ')}`)
    const work = treatments(room, wall.id)
    if (work.length) parts.push(`Work: ${work.join(', ')}`)
    wrap(`${i + 1}. ${name}${parts.length ? `: ${parts.join('. ')}` : ''}`).forEach((l) => lines.push(l))
  })
  const other = otherWork(room)
  if (other.length) wrap(`Floor and room work: ${other.join(', ')}`).forEach((l) => lines.push(l))

  y += 4
  for (const line of lines) {
    out.push(text(PAD, y, line))
    y += LINE_H
  }

  return { body: out.join(''), height: y + 12 }
}

function isCapture(target: CaptureRoom | CaptureV2): target is CaptureV2 {
  return Array.isArray((target as CaptureV2).rooms)
}

export function renderPlanSvg(target: CaptureRoom | CaptureV2, opts: PlanOptions = {}): string {
  const customer = opts.variant === 'customer'
  const whole = isCapture(target)
  const rooms = isCapture(target) ? target.rooms : [target]

  // One scale for every room, so rooms are comparable.
  let longest = 0
  for (const room of rooms) {
    const size = roomSize(room)
    longest = Math.max(longest, size.across, size.down)
    for (const wall of (room.walls ?? []).slice(4)) longest = Math.max(longest, num(wall.length_m) ?? 1)
  }
  const scale = MAX_DRAW / (longest || DEFAULT_LENGTH)

  const columns = rooms.length > 1 ? 2 : 1
  const blocks = rooms.map((room, i) => renderRoom(room, i, scale, customer))
  const body: string[] = []
  let y = 0
  for (let i = 0; i < blocks.length; i += columns) {
    const row = blocks.slice(i, i + columns)
    row.forEach((block, c) => {
      body.push(`<g transform="translate(${c * BLOCK_W} ${px(y)})">${block.body}</g>`)
    })
    y += Math.max(...row.map((b) => b.height))
  }
  if (!rooms.length) {
    body.push(text(PAD, 40, 'No rooms recorded', `fill="${MUTED}"`))
    y = 70
  }

  const width = columns * BLOCK_W
  const title = whole ? 'Property plan' : `Plan of ${clean((target as CaptureRoom).name, customer, 'room')}`
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${px(y)}" width="${width}" ` +
    `height="${px(y)}" font-family="sans-serif" font-size="13">` +
    `<title>${esc(title)}</title>` +
    `<rect x="0" y="0" width="${width}" height="${px(y)}" fill="#ffffff"/>` +
    body.join('') +
    `</svg>`
  )
}
