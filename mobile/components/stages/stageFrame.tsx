import type { ScreenProps } from '@/components/ui'
import { SyncStatus } from '@/components/survey/SyncStatus'
import type { Stage, StageId } from '@/lib/stages'

/** What every stage screen shows around its content: place in the five stages, and sync status. */
export function stageFrame(stages: Stage[], id: StageId): Pick<ScreenProps, 'steps' | 'status' | 'headerStatus'> {
  const current = stages.findIndex((s) => s.id === id)
  return {
    steps: current < 0 ? undefined : { total: stages.length, current, done: stages.map((s) => s.state === 'done') },
    status: <SyncStatus />,
    headerStatus: <SyncStatus compact />,
  }
}
