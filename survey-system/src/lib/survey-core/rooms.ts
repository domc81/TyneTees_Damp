// Room geometry: the four sides of a room, its walls, and where each is drawn.
// Shared by the app and the report plan so they agree on which wall is where.
// PURE and immutable: ids come from the caller.

import type { IssueType } from '../../types/survey-wizard.types'
import type { CaptureRoom, CaptureWall, RoomShape, WallSide } from './types'

/** In drawing order, which is also the meaning of wall 1 to 4 in imported rooms. */
export const WALL_SIDES: WallSide[] = ['front', 'right', 'rear', 'left']
export const SIDE_LABELS: Record<WallSide, string> = { front: 'Front', right: 'Right', rear: 'Rear', left: 'Left' }

const DEFAULT_LENGTH = 4
const DEFAULT_WIDTH = 3
const TOLERANCE = 0.005

export const dimension = (v: number | undefined): number | undefined =>
  typeof v === 'number' && Number.isFinite(v) && v > 0 && v < 1000 ? v : undefined

const near = (a: number, b: number) => Math.abs(a - b) < TOLERANCE

/** True once sides are stated on the walls (or were created here), so position in the list means nothing. */
function sidesAreExplicit(room: CaptureRoom): boolean {
  return Boolean(room.shape?.walls_made) || (room.walls ?? []).some((w) => w.side)
}

export function wallSide(room: CaptureRoom, index: number): WallSide | undefined {
  const wall = room.walls?.[index]
  if (!wall) return undefined
  return wall.side ?? (sidesAreExplicit(room) ? undefined : WALL_SIDES[index])
}

/** The wall's marks for issues that are on. Marks of an issue turned off are kept, not shown. */
export function wallIssues(room: CaptureRoom, wall: CaptureWall): IssueType[] {
  return (wall.affected ?? []).filter((issue) => room.issues?.includes(issue))
}

/** Sides with no wall because it was removed. */
export function removedSides(room: CaptureRoom): WallSide[] {
  if (!sidesAreExplicit(room)) return []
  return WALL_SIDES.filter((side) => !room.walls.some((w) => w.side === side))
}

/** Rectangle sides in metres: `across` = Front/Rear, `down` = Right/Left. */
export function roomSize(room: CaptureRoom): { across: number; down: number } {
  const length = dimension(room.shape?.length_m)
  const width = dimension(room.shape?.width_m)
  const wall = (side: WallSide) =>
    dimension(room.walls?.find((_, i) => wallSide(room, i) === side)?.length_m)
  const front = wall('front') ?? wall('rear')
  const side = wall('right') ?? wall('left')
  let swapped = false
  if (front !== undefined && length !== undefined && width !== undefined) {
    swapped = sidesAreExplicit(room)
      ? // Front is the length unless both walls state the opposite exactly (an imported room).
        side !== undefined && !near(front, length) && near(front, width) && near(side, length)
      : // Lay the room out so the front wall runs along whichever dimension it matches.
        Math.abs(front - width) < Math.abs(front - length)
  }
  return {
    across: (swapped ? width : length) ?? front ?? DEFAULT_LENGTH,
    down: (swapped ? length : width) ?? side ?? DEFAULT_WIDTH,
  }
}

export interface SideLine {
  side: WallSide
  x1: number
  y1: number
  x2: number
  y2: number
}

/** The four sides of a rectangle: Front along the bottom, then anticlockwise on screen. */
export function sideLines(left: number, top: number, w: number, h: number): Record<WallSide, SideLine> {
  const bottom = top + h
  const right = left + w
  return {
    front: { side: 'front', x1: left, y1: bottom, x2: right, y2: bottom },
    right: { side: 'right', x1: right, y1: bottom, x2: right, y2: top },
    rear: { side: 'rear', x1: right, y1: top, x2: left, y2: top },
    left: { side: 'left', x1: left, y1: top, x2: left, y2: bottom },
  }
}

/**
 * Plan of one room fitted into `box`. Coordinates start at the rectangle's top
 * left corner. `minSide` widens the short side of a long thin room.
 */
export function planGeometry(
  room: CaptureRoom,
  box: { width: number; height: number; minSide?: number }
): {
  width: number
  height: number
  estimated: boolean
  walls: { wallId: string; index: number; side?: WallSide; x1: number; y1: number; x2: number; y2: number }[]
  open: SideLine[]
  extras: { wallId: string; index: number; length: number }[]
} {
  const size = roomSize(room)
  const placed = room.walls.map((wall, index) => ({ wall, index, side: wallSide(room, index) }))
  const extra = placed.filter((p) => !p.side).map((p) => ({ ...p, metres: dimension(p.wall.length_m) ?? 1 }))
  const scale = Math.min(
    box.width / Math.max(size.across, ...extra.map((p) => p.metres)),
    box.height / size.down
  )
  const minSide = box.minSide ?? 0
  const width = Math.max(size.across * scale, Math.min(minSide, box.width))
  const height = Math.max(size.down * scale, Math.min(minSide, box.height))
  const lines = sideLines(0, 0, width, height)
  return {
    width,
    height,
    estimated: !(dimension(room.shape?.length_m) && dimension(room.shape?.width_m)),
    walls: placed.flatMap(({ wall, index, side }) =>
      side ? [{ ...lines[side], wallId: wall.id, index, side }] : []
    ),
    open: removedSides(room).map((side) => lines[side]),
    extras: extra.map((p) => ({ wallId: p.wall.id, index: p.index, length: p.metres * scale })),
  }
}

// --- Editing -----------------------------------------------------------------

const AXIS = { front: 'length_m', rear: 'length_m', right: 'width_m', left: 'width_m' } as const

const newWall = (id: string, label: string, length_m: number, side?: WallSide): CaptureWall => ({
  id,
  label,
  length_m,
  ...(side ? { side } : {}),
  affected: [],
  has_wallpaper: false,
  radiators: 0,
  sockets: 0,
  readings: [],
})

/** Writes down the sides an imported room implies, before an edit would shift them. */
function withSides(room: CaptureRoom): CaptureRoom {
  const walls = room.walls.map((wall, i) => {
    const side = wallSide(room, i)
    return side ? { ...wall, side } : wall
  })
  return { ...room, walls, shape: { ...room.shape, walls_made: true } }
}

/**
 * Replaces the room's dimensions (`shape` is the whole new shape). Creates the
 * four walls the first time length and width are both known; afterwards a sided
 * wall still matching the previous dimension follows it.
 */
export function setRoomShape(room: CaptureRoom, shape: RoomShape, newId: () => string): CaptureRoom {
  const cleared: NonNullable<RoomShape['cleared']> = {}
  const next: RoomShape = { length_m: shape.length_m, width_m: shape.width_m, height_m: shape.height_m }
  if (room.shape.walls_made) next.walls_made = true
  const previous: typeof cleared = {}
  for (const key of ['length_m', 'width_m'] as const) {
    previous[key] = dimension(room.shape[key]) ?? room.shape.cleared?.[key]
    if (!dimension(next[key]) && previous[key]) cleared[key] = previous[key]
  }
  if (cleared.length_m || cleared.width_m) next.cleared = cleared

  const length = dimension(next.length_m)
  const width = dimension(next.width_m)
  if (!room.walls.length && !next.walls_made && length && width) {
    const walls = WALL_SIDES.map((side) =>
      newWall(newId(), SIDE_LABELS[side], AXIS[side] === 'length_m' ? length : width, side)
    )
    return { ...room, shape: { ...next, walls_made: true }, walls }
  }

  const walls = room.walls.map((wall) => {
    if (!wall.side) return wall
    const key = AXIS[wall.side]
    const from = previous[key]
    const to = dimension(next[key])
    return from && to && near(wall.length_m, from) ? { ...wall, length_m: to } : wall
  })
  return { ...room, shape: next, walls }
}

/** An extra wall (alcove, chimney breast) that is not one of the four sides. */
export function addWall(
  room: CaptureRoom,
  wall: { label?: string; length_m: number },
  newId: () => string
): CaptureRoom {
  const base = withSides(room)
  let n = Math.max(5, base.walls.length + 1)
  while (base.walls.some((w) => w.label === `Wall ${n}`)) n++
  const label = wall.label?.trim() || `Wall ${n}`
  return { ...base, walls: [...base.walls, newWall(newId(), label, wall.length_m)] }
}

export function restoreSide(room: CaptureRoom, side: WallSide, newId: () => string): CaptureRoom {
  if (room.walls.some((_, i) => wallSide(room, i) === side)) return room
  const base = withSides(room)
  const length = dimension(base.shape[AXIS[side]]) ?? 0
  return { ...base, walls: [...base.walls, newWall(newId(), SIDE_LABELS[side], length, side)] }
}

export function removeWall(room: CaptureRoom, wallId: string): CaptureRoom {
  if (!room.walls.some((w) => w.id === wallId)) return room
  const base = withSides(room)
  const work = Object.fromEntries(
    Object.entries(base.work).map(([id, state]) => [
      id,
      state.wall_ids?.includes(wallId)
        ? { ...state, wall_ids: state.wall_ids.filter((w) => w !== wallId) }
        : state,
    ])
  )
  return { ...base, work, walls: base.walls.filter((w) => w.id !== wallId) }
}

export function updateWall(room: CaptureRoom, wallId: string, patch: Partial<CaptureWall>): CaptureRoom {
  return {
    ...room,
    walls: room.walls.map((w) => (w.id === wallId ? { ...w, ...patch, id: w.id } : w)),
  }
}
