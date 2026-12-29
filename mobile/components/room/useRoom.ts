import type { CaptureRoom } from '@core'
import { useCallback } from 'react'
import { useToast } from '@/components/ui'
import { useSurvey } from '@/lib/app'

export type EditRoom = (change: (room: CaptureRoom) => CaptureRoom) => void

/** One room of a survey. `edit` always applies to the newest saved room. */
export function useRoom(surveyId: string, roomId: string) {
  const survey = useSurvey(surveyId)
  const { save } = survey
  const toast = useToast()
  const edit = useCallback<EditRoom>(
    (change) => {
      save((c) => ({ ...c, rooms: c.rooms.map((r) => (r.id === roomId ? change(r) : r)) })).catch(() =>
        toast.show({ message: 'That could not be saved. Please try again.', tone: 'error' })
      )
    },
    [save, roomId, toast]
  )
  return { ...survey, room: survey.capture?.rooms.find((r) => r.id === roomId), edit }
}
