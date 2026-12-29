import type { CaptureV2 } from '@core'
import { useCallback } from 'react'
import { useToast } from '@/components/ui'

type Change = (current: CaptureV2) => CaptureV2

/** save() that says so when the phone could not write. */
export function useUpdate(save: (change: Change) => Promise<unknown>) {
  const toast = useToast()
  return useCallback(
    (change: Change) =>
      void Promise.resolve(save(change)).catch(() =>
        toast.show({ message: 'That was not saved. Check the phone has free space.', tone: 'error' })
      ),
    [save, toast]
  )
}
