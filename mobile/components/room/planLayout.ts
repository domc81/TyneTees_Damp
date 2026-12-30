// Where everything on the room plan sits: the walls, their touch areas and every label. Pure.
import { planGeometry, wallIssues, wallSide, type CaptureRoom, type WallSide } from '@core'
import type { IssueType } from '../../../survey-system/src/types/survey-wizard.types'
import { formatNumber } from '@/components/capture/format'
import { fontScale as caps, size, space, type, unitType } from '@/theme'

export const DEPTH = size.targetSm
/** A thin room is widened until the labels inside it still have somewhere to go. */
export const MIN_SIDE = size.targetSm * 3
export const WALL = space.sm
/** Plan text stops growing here, so the drawing keeps room for it. */
export const PLAN_TEXT_CAP = 1.3
const PILL_GAP = size.dot
const SIDE_GAP = space.xxs
/** Bare paper above the rear length and below the front one. */
const PAPER = space.xl
/** The smallest a drawing needs on each side of it: a thumb's reach, and room for the lengths. */
export const MARGIN = { x: size.targetSm / 2, y: PAPER + size.status + space.xxs + PILL_GAP + WALL / 2 }
/** The canvas is as tall as the drawing needs, between these. */
export const CANVAS = { min: MIN_SIDE + MARGIN.y * 2, max: 440, share: 0.45 }
export const READING = { dot: size.badge, top: size.disc }

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

export type PlanItem = Box & { key: string; side?: WallSide } & (
    | { kind: 'pill'; text: string }
    | { kind: 'putback' }
    | { kind: 'area'; text: string; numeral: 'display' | 'regular' }
    | { kind: 'badge'; issues: IssueType[]; more: number }
    | { kind: 'reading'; text: string; highest: boolean }
    | { kind: 'name' | 'ceiling'; text: string }
    /** Upright names run up the side walls */
    | { kind: 'wallName'; text: string; upright: boolean }
  )

/**
 * Touch area of a side. Horizontal walls stop short of the corners and vertical
 * walls start below them, so no two overlap; each reaches out to the card edge.
 */
export function sideBox(side: WallSide, cardWidth: number, w: number, h: number, top: number = MARGIN.y): Box {
  'worklet'
  const half = DEPTH / 2
  const x0 = (cardWidth - w) / 2
  if (side === 'front' || side === 'rear') {
    return {
      x: x0 + half,
      y: side === 'rear' ? 0 : top + h - half,
      width: w - DEPTH,
      height: top + half,
    }
  }
  return {
    x: side === 'left' ? 0 : x0 + w - half,
    y: top + half,
    width: x0 + half,
    height: h - DEPTH,
  }
}

// System digits run a little under 0.6 of the size; capitals with tracking a little over
const textWidth = (text: string, fontSize: number, em = 0.6) => Math.ceil(text.length * fontSize * em)
const scaled = (fontScale: number, cap: number) => Math.min(fontScale, cap)

function pillSize(text: string, fontScale: number) {
  const f = scaled(fontScale, caps.numeralSmall)
  const unit = textWidth('m', (unitType.small.fontSize ?? 0) * f, 0.9)
  return {
    width: textWidth(text, type.numeralSmall.fontSize * f) + space.xs + unit + space.sm * 2,
    height: Math.max(size.status + space.xxs, Math.ceil(type.numeralSmall.lineHeight * f) + space.xxs),
  }
}

function margins(room: CaptureRoom, cardWidth: number, fontScale: number) {
  const sided = room.walls.filter((_, i) => wallSide(room, i) === 'left' || wallSide(room, i) === 'right')
  const widest = Math.max(0, ...sided.map((w) => pillSize(formatNumber(w.length_m), fontScale).width))
  // A small phone keeps its drawing: past this the side pills ride over their wall instead
  const limit = Math.max(space.giant, (cardWidth - MIN_SIDE + space.md) / 2)
  const x = Math.min(limit, Math.max(MARGIN.x, widest ? widest + SIDE_GAP + WALL / 2 + space.xs : 0))
  // The ghost of an unmeasured room keeps the space its lengths will take
  return {
    x: widest ? x : size.key - space.sm,
    y: PAPER + pillSize('0', fontScale).height + PILL_GAP + WALL / 2,
  }
}

const fit = (room: CaptureRoom, cardWidth: number, canvasHeight: number, m: { x: number; y: number }) =>
  planGeometry(room, { width: cardWidth - m.x * 2, height: canvasHeight - m.y * 2, minSide: MIN_SIDE })

/** How tall the canvas has to be to hold this drawing and no more paper than it needs. */
export function planHeight(room: CaptureRoom, cardWidth: number, max: number, fontScale = 1) {
  const m = margins(room, cardWidth, fontScale)
  return Math.round(Math.min(max, Math.max(CANVAS.min, fit(room, cardWidth, max, m).height + m.y * 2)))
}

export function layoutPlan(room: CaptureRoom, cardWidth: number, canvasHeight = CANVAS.min, fontScale = 1) {
  const g = fit(room, cardWidth, canvasHeight, margins(room, cardWidth, fontScale))
  return { ...g, canvas: canvasHeight, top: (canvasHeight - g.height) / 2 }
}

export const overlaps = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

const inside = (a: Box, b: Box) =>
  a.x >= b.x && a.y >= b.y && a.x + a.width <= b.x + b.width && a.y + a.height <= b.y + b.height

const ORDER: WallSide[] = ['rear', 'right', 'front', 'left']

type Size = { width: number; height: number }

const grow = (box: Box, by: number): Box => ({
  x: box.x - by,
  y: box.y - by,
  width: box.width + by * 2,
  height: box.height + by * 2,
})

/**
 * The plan's labels, placed one at a time in order of importance so that none
 * covers another. What no longer fits is left out: wall names go first, then the
 * ceiling height, then the room name. The area, the issue letters (which mark an
 * affected wall without colour) and then the readings come before any of them.
 */
export function planScene(room: CaptureRoom, cardWidth: number, canvasHeight = CANVAS.min, fontScale = 1) {
  const g = layoutPlan(room, cardWidth, canvasHeight, fontScale)
  const { width: w, height: h, top: y0 } = g
  const x0 = (cardWidth - w) / 2
  const f = scaled(fontScale, PLAN_TEXT_CAP)
  const items: PlanItem[] = []
  const interior = { x: x0 + WALL / 2, y: y0 + WALL / 2, width: w - WALL, height: h - WALL }
  const free = (box: Box) => !items.some((other) => overlaps(box, other))
  /** Free, and standing back from every reading and issue letter. */
  const clear = (box: Box, by: number) =>
    free(box) && !items.some((o) => (o.kind === 'reading' || o.kind === 'badge') && overlaps(grow(box, by), o))

  const walls = g.walls
    .map((line) => ({ ...line, side: line.side!, wall: room.walls[line.index] }))
    .sort((a, b) => ORDER.indexOf(a.side) - ORDER.indexOf(b.side))

  for (const { side, wall } of walls) {
    const text = formatNumber(wall.length_m)
    const pill = pillSize(text, fontScale)
    const off = WALL / 2 + PILL_GAP
    const middleX = x0 + (w - pill.width) / 2
    const middleY = y0 + (h - pill.height) / 2
    const at = {
      rear: { x: middleX, y: y0 - off - pill.height },
      front: { x: middleX, y: y0 + h + off },
      left: { x: Math.max(0, x0 - WALL / 2 - SIDE_GAP - pill.width), y: middleY },
      right: { x: Math.min(cardWidth - pill.width, x0 + w + WALL / 2 + SIDE_GAP), y: middleY },
    }[side]
    items.push({ kind: 'pill', key: `pill-${wall.id}`, side, text, ...at, ...pill })
  }

  for (const { side } of g.open) {
    const chip = {
      width: textWidth('Put back', type.caption.fontSize * f, 0.56) + space.sm,
      height: Math.ceil(type.caption.lineHeight * f) + space.xxs,
    }
    const cx = side === 'left' ? x0 : side === 'right' ? x0 + w : x0 + w / 2
    const cy = side === 'rear' ? y0 : side === 'front' ? y0 + h : y0 + h / 2
    items.push({ kind: 'putback', key: `putback-${side}`, side, x: cx - chip.width / 2, y: cy - chip.height / 2, ...chip })
  }

  const { length_m, width_m } = room.shape
  const area = length_m && width_m && length_m > 0 && width_m > 0 ? formatNumber(length_m * width_m) : undefined
  let areaBox: Box | undefined
  if (area) {
    const measure = (numeral: 'display' | 'regular') => {
      const variant = numeral === 'display' ? type.numeralDisplay : type.numeral
      const k = scaled(fontScale, numeral === 'display' ? caps.numeralDisplay : caps.numeral)
      const unit = (unitType[numeral].fontSize ?? 0) * k
      return {
        width: textWidth(area, variant.fontSize * k, 0.58) + space.xs + textWidth('m²', unit, 0.7),
        height: Math.ceil(variant.lineHeight * k),
      }
    }
    const numeral = measure('display').width <= interior.width - space.sm ? 'display' : 'regular'
    const box = measure(numeral)
    // Steps a little away from readings on the front or rear wall, so the lines by it still fit
    const read = (side: WallSide) => Number(walls.some((l) => l.side === side && l.wall.readings.length))
    const nudge = (read('rear') - read('front')) * space.xs
    areaBox = { x: x0 + (w - box.width) / 2, y: y0 + (h - box.height) / 2 + nudge, ...box }
    items.push({ kind: 'area', key: 'area', text: area, numeral, ...areaBox })
  }

  /** Sitting on the wall line itself, for a room too crowded to take it inside. */
  const onWall = (side: WallSide, box: { width: number; height: number }) => {
    const flat = side === 'front' || side === 'rear'
    const reach = ((flat ? w : h) + WALL - (flat ? box.width : box.height)) / 2
    // Held back from the length pill outside, so the rest of it leans into the room
    const out = Math.min((flat ? box.height : box.width) / 2, WALL / 2 + PILL_GAP)
    for (let shift = 0; shift <= reach; shift += space.xxs) {
      for (const offset of shift ? [-shift, shift] : [0]) {
        const spot = {
          x: flat
            ? x0 + (w - box.width) / 2 + offset
            : side === 'left'
              ? x0 - out
              : x0 + w + out - box.width,
          y: flat
            ? side === 'rear'
              ? y0 - out
              : y0 + h + out - box.height
            : y0 + (h - box.height) / 2 + offset,
          ...box,
        }
        if (free(spot)) return spot
      }
    }
    return undefined
  }

  /** The first free spot along a wall, working out from its middle. */
  const along = (side: WallSide, box: Size, rows: number) => {
    const flat = side === 'front' || side === 'rear'
    const reach = (flat ? w : h) / 2
    const step = flat ? box.height : box.width
    for (let row = 0; row < rows; row++) {
      const depth = WALL / 2 + space.xs + row * (step + space.xs)
      // A label past the middle would be read as the opposite wall's
      if (row && depth + step > (flat ? h : w) / 2) break
      for (let shift = 0; shift <= reach; shift += space.xs) {
        for (const offset of shift ? [-shift, shift] : [0]) {
          const spot = {
            x: flat
              ? x0 + (w - box.width) / 2 + offset
              : side === 'left'
                ? x0 + depth
                : x0 + w - depth - box.width,
            y: flat
              ? side === 'rear'
                ? y0 + depth
                : y0 + h - depth - box.height
              : y0 + (h - box.height) / 2 + offset,
            ...box,
          }
          if (inside(spot, interior) && free(spot)) return spot
        }
      }
    }
    return undefined
  }

  // Readings have a height up the wall but no place along it, so they are spread from the middle
  const readings = walls.flatMap(({ side, wall }) =>
    [...wall.readings]
      .map((r, i) => ({ value: r.value, i }))
      .sort((a, b) => b.value - a.value)
      .map((r, rank) => ({ ...r, rank, side, id: wall.id }))
  )
  readings.sort((a, b) => Number(a.rank > 0) - Number(b.rank > 0) || b.value - a.value)

  type Part = Size & { item: (at: Box) => PlanItem }
  const readingPart = ({ side, id, i, value, rank }: (typeof readings)[number]): Part => {
    const highest = rank === 0
    const text = formatNumber(value)
    const d = Math.ceil((highest ? READING.top : READING.dot) * f)
    return {
      width: Math.max(d, textWidth(text, type.overline.fontSize * f) + space.xs),
      height: d,
      item: (at) => ({ kind: 'reading', key: `reading-${id}-${i}`, side, text, highest, ...at }),
    }
  }

  const badge = Math.ceil(size.badge * f)
  const badges = new Map<WallSide, Part>()
  for (const { side, wall } of walls) {
    const issues = wallIssues(room, wall)
    if (!issues.length) continue
    const flat = side === 'front' || side === 'rear'
    // Past two, one letter and a count: the wall's row and sheet name them all
    const more = issues.length > 2 ? issues.length - 1 : 0
    const shown = more ? issues.slice(0, 1) : issues
    const long = shown.length * badge + (shown.length - 1) * space.xxs
    badges.set(side, {
      ...(more
        ? { width: badge + textWidth(`+${more}`, type.overline.fontSize * f), height: badge }
        : flat
          ? { width: long, height: badge }
          : { width: badge, height: long }),
      item: (at) => ({ kind: 'badge', key: `badge-${wall.id}`, side, issues: shown, more, ...at }),
    })
  }

  /** A wall's marks as one evenly spaced line along it, centred where it can be. */
  const together = (side: WallSide, parts: Part[], rows: number) => {
    const flat = side === 'front' || side === 'rear'
    const length = parts.reduce((sum, p) => sum + (flat ? p.width : p.height), space.sm * (parts.length - 1))
    const depth = Math.max(...parts.map((p) => (flat ? p.height : p.width)))
    const spot = along(side, flat ? { width: length, height: depth } : { width: depth, height: length }, rows)
    if (!spot) return false
    let start = flat ? spot.x : spot.y
    for (const p of parts) {
      const x = flat ? start : spot.x + (depth - p.width) / 2
      const y = flat ? spot.y + (depth - p.height) / 2 : start
      items.push(p.item({ x, y, width: p.width, height: p.height }))
      start += (flat ? p.width : p.height) + space.sm
    }
    return true
  }

  const alone = (side: WallSide, part: Part, rows: number) => {
    const spot = along(side, part, rows) ?? onWall(side, part)
    if (spot) items.push(part.item({ ...part, ...spot }))
    return !!spot
  }

  // First each wall's letter and highest reading, so that no wall goes without
  const grouped = new Set<WallSide>()
  const before = items.length
  const every = walls.every(({ side }) => {
    const top = readings.find((r) => r.side === side && r.rank === 0)
    const mark = badges.get(side)
    const parts = [top && readingPart(top), mark].filter((p): p is Part => !!p)
    if (!parts.length) return true
    if (together(side, parts, 3)) {
      grouped.add(side)
      return true
    }
    return !mark || alone(side, mark, 3)
  })
  // Too crowded to group: the letters go in first, each wherever it fits
  if (!every) {
    items.length = before
    grouped.clear()
    for (const [side, mark] of badges) alone(side, mark, 3)
  }
  for (const r of readings.filter((r) => r.rank === 0 && !grouped.has(r.side))) {
    alone(r.side, readingPart(r), 6)
  }
  // Then as many of the other readings as the line will take
  for (const { side } of walls) {
    const [top, ...rest] = readings.filter((r) => r.side === side).map(readingPart)
    if (!rest.length) continue
    if (!grouped.has(side)) {
      for (const part of rest) {
        const spot = along(side, part, 2)
        if (spot) items.push(part.item({ ...part, ...spot }))
      }
      continue
    }
    const mine = items.filter((i) => i.side === side && (i.kind === 'reading' || i.kind === 'badge'))
    for (const item of mine) items.splice(items.indexOf(item), 1)
    const mark = badges.get(side)
    let count = rest.length
    while (count && !together(side, [top, ...(mark ? [mark] : []), ...rest.slice(0, count)], 3)) count--
    if (!count) items.push(...mine)
  }

  const centred = (text: string, variant: { fontSize: number; lineHeight: number }, y: (height: number) => number) => {
    const wanted = textWidth(text, variant.fontSize * f, 0.56)
    const height = Math.ceil(variant.lineHeight * f)
    // Ellipsised to what is free, but a name cut to a few letters says nothing
    const least = Math.min(wanted, size.key)
    for (let width = Math.min(wanted, interior.width - space.sm); width >= least; width -= space.sm) {
      const box = { x: x0 + (w - width) / 2, y: y(height), width, height }
      if (inside(box, interior) && clear(box, space.xxs)) return box
    }
    return undefined
  }

  const ceiling = room.shape.height_m ? `ceiling ${formatNumber(room.shape.height_m)} m` : undefined
  const name = centred(room.name, type.heading, (height) =>
    areaBox ? areaBox.y - height : y0 + (h - height) / 2
  )
  // An unmeasured room keeps its middle for the button that measures it
  if (name && (area || g.walls.length)) items.push({ kind: 'name', key: 'name', text: room.name, ...name })
  const low = name && ceiling && areaBox
    ? centred(ceiling, type.caption, () => areaBox.y + areaBox.height)
    : undefined
  if (low && ceiling) items.push({ kind: 'ceiling', key: 'ceiling', text: ceiling, ...low })

  if (name && (!ceiling || !areaBox || low)) {
    const before = items.length
    const all = walls.every(({ side, wall }) => {
      const text = wall.label
      const flat = side === 'front' || side === 'rear'
      const long = Math.min(size.illustration.width / 2, textWidth(text, type.overline.fontSize * f, 0.72) + space.xs)
      const thick = Math.ceil(type.overline.lineHeight * f)
      const box = flat ? { width: long, height: thick } : { width: thick, height: long }
      const depth = WALL / 2 + space.xs
      const inset = WALL / 2 + space.xxs
      const x = side === 'left' ? x0 + inset : x0 + w - inset - box.width
      const y = side === 'rear' ? y0 + depth : y0 + h - depth - box.height
      // Centred on its wall; if the marks are there, at the wall's left or top end
      const spot = [
        { x: flat ? x0 + (w - box.width) / 2 : x, y: flat ? y : y0 + (h - box.height) / 2 },
        { x: flat ? x0 + inset : x, y: flat ? y : y0 + inset },
      ]
        .map((at) => ({ ...at, ...box }))
        .find((at) => inside(at, interior) && clear(at, space.sm))
      if (spot) items.push({ kind: 'wallName', key: `wallName-${wall.id}`, side, text, upright: !flat, ...spot })
      return !!spot
    })
    // All of them or none: a room with only some walls named reads as a mistake
    if (!all) items.length = before
  }

  return { ...g, x0, items }
}
