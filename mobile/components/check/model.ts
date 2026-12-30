import type { CaptureV2, CheckItem } from '@core'
import { checkHref } from './target'

/** A finding is one problem recorded in one room: damp in the kitchen is one, woodworm there another. */
export const findingsCount = (capture: CaptureV2) => capture.rooms.reduce((n, r) => n + r.issues.length, 0)

export const counts = (capture: CaptureV2, photos: unknown[]) => [
  { value: capture.rooms.length, caption: capture.rooms.length === 1 ? 'Room' : 'Rooms' },
  { value: findingsCount(capture), caption: findingsCount(capture) === 1 ? 'Finding' : 'Findings' },
  { value: photos.length, caption: photos.length === 1 ? 'Photo' : 'Photos' },
]

export const CHECK_GROUPS = [
  { id: 'property', title: 'Property' },
  { id: 'outside', title: 'Outside' },
  { id: 'rooms', title: 'Rooms' },
  { id: 'whole', title: 'Whole property' },
] as const

/** A check belongs to the stage its link opens. */
export function groupOf(surveyId: string, check: CheckItem, capture: CaptureV2) {
  const href = checkHref(surveyId, check, capture) as { pathname: string; params: { stage?: string } }
  return href.params.stage ?? 'rooms'
}

export const things = (n: number) => `${n} ${n === 1 ? 'thing' : 'things'} left`
