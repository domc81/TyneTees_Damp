'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import type { TodayTask } from '@/lib/today'
import { focusRing, plural } from './format'
import { GROUPS } from './groups'
import type { TaskHandlers } from './TaskCard'
import { TaskGroup } from './TaskGroup'
import { taskId, type Hidden } from './useToday'

/** The server takes this many at a time. */
const LIMIT = 100

const rank = (task: TodayTask) => GROUPS.findIndex((g) => g.keys.includes(task.key))

interface OlderSectionProps extends TaskHandlers {
  tasks: TodayTask[]
  hidden: Record<string, Hidden>
  busy: string | null
  marking: boolean
  onMarkSent: (tasks: TodayTask[]) => Promise<void>
  /** Folded unless a harness asks otherwise */
  initiallyOpen?: boolean
}

export function OlderSection({ tasks, marking, onMarkSent, initiallyOpen = false, ...rows }: OlderSectionProps) {
  const [open, setOpen] = useState(initiallyOpen)
  const [asked, setAsked] = useState<TodayTask[] | null>(null)

  const present = tasks.filter((t) => !rows.hidden[taskId(t)])
  const sent = tasks.filter((t) => t.already_sent === 'open')
  const answered = tasks.filter((t) => t.already_sent === 'accepted' || t.already_sent === 'declined')
  const rest = tasks
    .filter((t) => !t.already_sent)
    .sort((a, b) => rank(a) - rank(b))
  const toMark = sent.filter((t) => !rows.hidden[taskId(t)]).slice(0, LIMIT)

  return (
    <section aria-label="Older">
      <h2 className="border-b border-white/10">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          className={`flex min-h-11 w-full items-center gap-2 rounded-lg pb-2 text-left text-base font-semibold text-white ${focusRing}`}
        >
          Older <span className="font-normal tabular-nums text-white/60">{present.length}</span>
          <ChevronDown
            className={`ml-auto h-5 w-5 text-white/60 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      </h2>
      {!open && toMark.length > 0 && (
        <p className="mt-2 text-sm text-white/60">
          Includes {toMark.length} {plural(toMark.length, 'quote', 'quotes')} already sent.
        </p>
      )}
      {open && (
        <div className="mt-6 space-y-8">
          <TaskGroup
            title="Quotes already sent"
            tasks={sent}
            {...rows}
            footer={
              toMark.length > 0 && (
                <button
                  type="button"
                  disabled={marking}
                  onClick={() => setAsked(toMark)}
                  className={`btn-secondary mt-3 min-h-11 text-sm ${focusRing}`}
                >
                  {marking
                    ? 'Working...'
                    : toMark.length === 1 ? 'Mark it as sent' : `Mark all ${toMark.length} as sent`}
                </button>
              )
            }
          />
          <TaskGroup title="Customer has answered" tasks={answered} {...rows} />
          <TaskGroup title="Other older jobs" tasks={rest} {...rows} />
        </div>
      )}
      <ConfirmDialog
        open={!!asked}
        title={asked?.length === 1 ? 'Mark 1 job as sent?' : `Mark ${asked?.length} jobs as sent?`}
        message={
          asked?.length === 1
            ? 'Its quote went out before this list existed. Nothing is emailed. It moves to Sent, where you can follow it up.'
            : 'Their quotes went out before this list existed. Nothing is emailed. They move to Sent, where you can follow them up.'
        }
        confirmLabel="Mark as sent"
        busy={marking}
        onCancel={() => setAsked(null)}
        onConfirm={async () => {
          if (!asked) return
          await onMarkSent(asked)
          setAsked(null)
        }}
      />
    </section>
  )
}
