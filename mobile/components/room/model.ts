// Words, names and small rules shared by the room screens.
import { FLOOR_LEVELS, ROOM_NAMES, type CaptureRoom, type CaptureWall, type WallSide } from '@core'
import { formatNumber } from '@/components/capture/format'
import { Bug, CloudFog, Droplet, TreeDeciduous, type LucideIcon } from 'lucide-react-native'
import type { IssueKey } from '@/theme'
import type { FloorLevel, IssueType, RoomType } from '../../../survey-system/src/types/survey-wizard.types'

export { formatNumber }

export const ISSUES: { key: IssueKey; label: string; letter: string; icon: LucideIcon }[] = [
  { key: 'damp', label: 'Damp', letter: 'D', icon: Droplet },
  { key: 'condensation', label: 'Condensation', letter: 'C', icon: CloudFog },
  { key: 'timber_decay', label: 'Timber', letter: 'T', icon: TreeDeciduous },
  { key: 'woodworm', label: 'Woodworm', letter: 'W', icon: Bug },
]

export const issueInfo = (key: IssueType) => ISSUES.find((i) => i.key === key) ?? ISSUES[0]

export const PHOTO_CATEGORY: Record<IssueType, string> = {
  damp: 'damp_evidence',
  condensation: 'condensation_evidence',
  timber_decay: 'timber_damage',
  woodworm: 'woodworm_evidence',
}

export const floorLabel = (floor: FloorLevel) => {
  const label = FLOOR_LEVELS.find((f) => f.value === floor)?.label ?? 'Ground Floor'
  return label.charAt(0) + label.slice(1).toLowerCase()
}

export function sizeText(room: CaptureRoom): string {
  const { length_m, width_m } = room.shape
  if (!length_m || !width_m) return 'Not measured'
  return `${formatNumber(length_m)} x ${formatNumber(width_m)} m`
}

export const wallName = (wall: Pick<CaptureWall, 'label'>, side?: WallSide) =>
  side && !/wall/i.test(wall.label) ? `${wall.label} wall` : wall.label

export const topReading = (wall: CaptureWall): number | undefined =>
  wall.readings.length ? Math.max(...wall.readings.map((r) => r.value)) : undefined

export function wallSpoken(wall: CaptureWall, side?: WallSide): string {
  const n = wall.readings.length
  return [
    wallName(wall, side),
    `${formatNumber(wall.length_m)} ${wall.length_m === 1 ? 'metre' : 'metres'}`,
    ...wall.affected.map((i) => issueInfo(i).label.toLowerCase()),
    ...(n ? [`${n} ${n === 1 ? 'reading' : 'readings'}`] : []),
  ].join(', ')
}

const used = (rooms: CaptureRoom[], name: string) =>
  rooms.some((r) => r.name.trim().toLowerCase() === name.toLowerCase())

/** A name already taken gets the next number: Bedroom, Bedroom 2. */
export function uniqueName(rooms: CaptureRoom[], wanted: string): string {
  const name = wanted.trim()
  if (!used(rooms, name)) return name
  const base = name.replace(/\s+\d+$/, '')
  let n = 2
  while (used(rooms, `${base} ${n}`)) n++
  return `${base} ${n}`
}

/** Names not yet used; a numbered set that is full offers its next number. */
export function nameChips(rooms: CaptureRoom[]): string[] {
  const free = ROOM_NAMES.map((r) => r.name).filter((name) => !used(rooms, name))
  const numbered = ROOM_NAMES.filter((r) => /\s1$/.test(r.name)).map((r) => r.name.replace(/\s1$/, ''))
  for (const base of numbered) {
    if (free.some((name) => name.startsWith(`${base} `))) continue
    free.unshift(uniqueName(rooms, `${base} 1`))
  }
  return free
}

export function roomTypeOf(name: string): RoomType {
  const base = (value: string) => value.replace(/\s+\d+$/, '').toLowerCase()
  return ROOM_NAMES.find((r) => base(r.name) === base(name.trim()))?.room_type ?? 'other'
}

export function newRoom(id: string, name: string, floor_level: FloorLevel): CaptureRoom {
  return {
    id,
    name,
    room_type: roomTypeOf(name),
    floor_level,
    shape: {},
    walls: [],
    issues: [],
    findings: {},
    work: {},
  }
}
