import { FINDINGS, type CaptureV2, type CheckItem } from '@core'
import type { Href } from 'expo-router'

type Stage = 'property' | 'outside' | 'rooms' | 'whole'

/** Where a check is put right: the exact screen, with what to point at. */
export function checkHref(id: string, check: CheckItem, capture?: CaptureV2 | null): Href {
  const stage = (name: Stage, params: Record<string, string> = {}): Href => ({
    pathname: '/survey/[id]/[stage]',
    params: { id, stage: name, ...params },
  })
  const room = (roomId: string, params: Record<string, string> = {}): Href => ({
    pathname: '/survey/[id]/room/[roomId]',
    params: { id, roomId, ...params },
  })
  const known = (roomId: string) => !capture || capture.rooms.some((r) => r.id === roomId)
  const { roomId, itemId, wallId, field } = check
  const point: Record<string, string> = {
    ...(itemId ? { item: itemId } : {}),
    ...(field ? { field } : {}),
  }

  if (check.id.startsWith('non_finite')) {
    const index = field?.match(/^capture\.rooms\[(\d+)\]/)?.[1]
    if (index !== undefined) {
      const found = capture?.rooms[Number(index)]
      return found ? room(found.id) : stage('rooms')
    }
    if (field?.startsWith('capture.site')) return stage('property')
    if (field?.startsWith('capture.external')) return stage('outside')
    return stage('whole')
  }
  if (check.id === 'front_photo' || check.id.startsWith('property:')) return stage('property')
  if (check.id.startsWith('outside:')) return stage('outside')
  if (check.id === 'no_rooms') return stage('rooms')
  if (roomId) {
    if (!known(roomId)) return stage('rooms')
    if (wallId) return room(roomId, { wall: wallId })
    const works: Href = { pathname: '/survey/[id]/works/[roomId]', params: { id, roomId, ...point } }
    if (itemId || check.id.startsWith('exclusive')) return works
    const issues = capture?.rooms.find((r) => r.id === roomId)?.issues ?? []
    const issue = issues.find((i) => i === field || FINDINGS[i].some((f) => f.field === field))
    return issue ? room(roomId, { issue }) : room(roomId)
  }
  if (itemId) return stage('whole', point)
  return stage('whole')
}
