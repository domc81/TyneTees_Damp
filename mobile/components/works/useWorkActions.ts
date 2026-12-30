import {
  acceptSuggestion,
  restoreValue,
  setItemWalls,
  setWorkValue,
  switchItem,
  type CaptureV2,
  type FieldValue,
  type ItemView,
} from '@core'
import { useMemo } from 'react'
import { useUpdate } from '@/components/capture'
import { useToast } from '@/components/ui'

type Save = (change: (c: CaptureV2) => CaptureV2) => Promise<unknown>
type Work = CaptureV2['property_works']

const workOf = (c: CaptureV2, roomId?: string): Work =>
  (roomId === undefined ? c.property_works : c.rooms.find((r) => r.id === roomId)?.work) ?? {}

/** Puts back only the items that one switch changed, so later edits elsewhere survive the undo. */
function putBack(c: CaptureV2, roomId: string | undefined, before: Work, after: Work): CaptureV2 {
  const work = { ...workOf(c, roomId) }
  for (const id of new Set([...Object.keys(before), ...Object.keys(after)])) {
    if (JSON.stringify(before[id]) === JSON.stringify(after[id])) continue
    if (before[id]) work[id] = before[id]
    else delete work[id]
  }
  return roomId === undefined
    ? { ...c, property_works: work }
    : { ...c, rooms: c.rooms.map((r) => (r.id === roomId ? { ...r, work } : r)) }
}

/** Every edit a work item can make, at room level or (no roomId) for the whole property. */
export function useWorkActions(save: Save, roomId?: string) {
  const update = useUpdate(save)
  const toast = useToast()
  return useMemo(() => {
    const ref = (itemId: string, field: string) => ({ roomId, itemId, field })
    return {
      toggle(view: ItemView, on: boolean) {
        let before: Work = {}
        let after: Work = {}
        let off: string[] = []
        update((c) => {
          before = workOf(c, roomId)
          const result = switchItem(c, { roomId, itemId: view.item.id }, on)
          after = workOf(result.capture, roomId)
          off = result.switchedOff
          if (off.length || !on) {
            toast.show({
              message: off.length
                ? `${off.join(' and ')} switched off: a room has one or the other`
                : `${view.item.label} switched off`,
              actionLabel: 'Undo',
              onAction: () => update((now) => putBack(now, roomId, before, after)),
            })
          }
          return result.capture
        })
      },
      walls: (itemId: string, wallIds: string[]) => update((c) => setItemWalls(c, { roomId, itemId }, wallIds)),
      set: (itemId: string, field: string, value: FieldValue | undefined) =>
        update((c) => setWorkValue(c, ref(itemId, field), value)),
      accept: (itemId: string, fields: string[]) =>
        update((c) => fields.reduce((next, field) => acceptSuggestion(next, ref(itemId, field)), c)),
      /** Back to what the measurements give; the figure was asked for, so it is accepted too. */
      useMeasured: (itemId: string, field: string) =>
        update((c) => acceptSuggestion(restoreValue(c, ref(itemId, field)), ref(itemId, field))),
    }
  }, [update, toast, roomId])
}

export type WorkActions = ReturnType<typeof useWorkActions>
