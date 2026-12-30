'use client'

import { useState, type ReactNode } from 'react'
import type { TodayTask } from '@/lib/today'
import { Collapse } from './Collapse'
import { focusRing } from './format'
import { TaskCard, type TaskHandlers } from './TaskCard'
import { taskId, type Hidden } from './useToday'

const SHOWN = 4

interface TaskGroupProps extends TaskHandlers {
  title: string
  tasks: TodayTask[]
  hidden: Record<string, Hidden>
  busy: string | null
  /** Sits under the rows */
  footer?: ReactNode
}

export function TaskGroup({ title, tasks, hidden, busy, footer, ...handlers }: TaskGroupProps) {
  const [all, setAll] = useState(false)
  const present = tasks.filter((t) => !hidden[taskId(t)]?.gone)
  if (present.length === 0) return null
  const count = present.filter((t) => !hidden[taskId(t)]).length
  const more = present.length - SHOWN

  return (
    <section aria-label={title}>
      <h2 className="border-b border-white/10 pb-2 text-base font-semibold text-white">
        {title} <span className="ml-1 font-normal tabular-nums text-white/60">{count}</span>
      </h2>
      <div className="divide-y divide-white/10">
        {(all ? present : present.slice(0, SHOWN)).map((task) => (
          <Collapse key={taskId(task)} leaving={!!hidden[taskId(task)]}>
            <TaskCard task={task} busy={busy === taskId(task)} {...handlers} />
          </Collapse>
        ))}
      </div>
      {more > 0 && (
        <button
          type="button"
          aria-expanded={all}
          onClick={() => setAll((v) => !v)}
          className={`min-h-11 rounded-lg text-sm font-medium text-white/70 hover:text-white ${focusRing}`}
        >
          {all ? 'Show fewer' : `Show ${more} more`}
        </button>
      )}
      {footer}
    </section>
  )
}
