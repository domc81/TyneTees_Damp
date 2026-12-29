/**
 * Rebuilds a legacy survey as if it had been captured natively.
 *
 * fromLegacy keeps the original document (`passthrough`) so that an untouched
 * survey writes back verbatim. That makes a plain round trip pass whatever the
 * catalogue does, so it is no evidence that work items emit the right data.
 * Here the passthrough is removed: every quantity must come from work items,
 * walls and findings.
 */
import { applyDerivations, acceptSuggestion } from '../../src/lib/survey-core/derive'
import { fromLegacy } from '../../src/lib/survey-core/legacy'
import type { CaptureV2 } from '../../src/lib/survey-core/types'

const stripPassthrough = (c: CaptureV2): CaptureV2 =>
  JSON.parse(JSON.stringify(c, (key, value) => (key === 'passthrough' ? undefined : value)))

export function asNative(surveyData: any, rooms: any[]): CaptureV2 {
  let capture = stripPassthrough(fromLegacy(surveyData, rooms))

  // Two legacy quantities were implied by a blank field. A native capture never
  // implies them: the surveyor switches the work on and accepts the suggestion.
  const accept: { roomId: string; itemId: string; field: string }[] = []
  for (const row of rooms) {
    const room = capture.rooms.find((r) => r.id === row.id)!
    const timber = room.issues.includes('timber_decay') ? row.room_data?.timber_decay : undefined
    if (timber?.flooring_area > 0 && timber.timber_floor_strip_area === undefined) {
      room.work['timber_decay.strip_floor'] = { on: true, values: {}, source: {} }
      accept.push({ roomId: room.id, itemId: 'timber_decay.strip_floor', field: 'timber_floor_strip_area' })
    }
    const damp = room.issues.includes('damp') ? row.room_data?.damp : undefined
    const component = ['resin_topcoat_area', 'resin_primer_area', 'resin_grip_grit_area']
    if (damp?.floor_treatment === 'resin_membrane' && component.every((f) => damp[f] === undefined)) {
      accept.push({ roomId: room.id, itemId: 'damp.floor_resin', field: 'resin_topcoat_area' })
    }
  }
  capture = applyDerivations(capture).capture
  for (const ref of accept) capture = acceptSuggestion(capture, ref)
  return applyDerivations(capture).capture
}
