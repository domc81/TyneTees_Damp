// Room changes that core has no function for. Pure.
import { removeWall, updateWall, wallIssues, wallSide, type CaptureReading, type CaptureRoom, type CaptureWall } from '@core'
import type { IssueType } from '../../../survey-system/src/types/survey-wizard.types'

export const withIssue = (room: CaptureRoom, issue: IssueType): CaptureRoom =>
  room.issues.includes(issue) ? room : { ...room, issues: [...room.issues, issue] }

/**
 * `issues` is what the surveyor now sees selected. Choosing one turns it on for the room;
 * unchoosing leaves the room's issue. Hidden marks of issues that are off are kept.
 */
export function setWallIssues(room: CaptureRoom, wallId: string, issues: IssueType[]): CaptureRoom {
  const wall = room.walls.find((w) => w.id === wallId)
  if (!wall) return room
  const shown = wallIssues(room, wall)
  const kept = wall.affected.filter((i) => issues.includes(i) || !shown.includes(i))
  const affected = [...kept, ...issues.filter((i) => !kept.includes(i))]
  return issues.reduce(withIssue, updateWall(room, wallId, { affected }))
}

export function changeReadings(
  room: CaptureRoom,
  wallId: string,
  change: (readings: CaptureReading[]) => CaptureReading[]
): CaptureRoom {
  const wall = room.walls.find((w) => w.id === wallId)
  return wall ? updateWall(room, wallId, { readings: change(wall.readings) }) : room
}

/** Removes a wall and returns how to put it back, work selections included. */
export function takeWall(room: CaptureRoom, wallId: string) {
  const index = room.walls.findIndex((w) => w.id === wallId)
  const side = wallSide(room, index)
  const wall: CaptureWall = { ...room.walls[index], ...(side ? { side } : {}) }
  const items = Object.keys(room.work).filter((id) => room.work[id].wall_ids?.includes(wallId))
  return {
    wall,
    remove: (current: CaptureRoom) => removeWall(current, wallId),
    restore(current: CaptureRoom): CaptureRoom {
      if (current.walls.some((w) => w.id === wallId || (side && w.side === side))) return current
      const walls = [...current.walls]
      walls.splice(index, 0, wall)
      const work = { ...current.work }
      for (const id of items) {
        if (work[id]) work[id] = { ...work[id], wall_ids: [...(work[id].wall_ids ?? []), wallId] }
      }
      return { ...current, walls, work }
    },
  }
}
