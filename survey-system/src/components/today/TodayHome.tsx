'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Plus } from 'lucide-react'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { useAuth } from '@/context/AuthContext'
import type { TodayTask } from '@/lib/today'
import type { ActionSpec } from './actions'
import { Bridge } from './Bridge'
import { Collapse } from './Collapse'
import { GROUPS } from './groups'
import { clockTime, focusRing, greeting, longDate, plural } from './format'
import { MarkPaidDialog } from './MarkPaidDialog'
import { OlderSection } from './OlderSection'
import { LoadError, TodaySkeleton } from './Placeholders'
import { SummaryLine } from './SummaryLine'
import { TaskCard, type TaskHandlers } from './TaskCard'
import { TaskGroup } from './TaskGroup'
import { BULK, taskId, useToday } from './useToday'

type Dialog = { kind: 'paid' | 'remind'; task: TodayTask } | null

export default function TodayHome() {
  const { profile } = useAuth()
  const { list, loadedAt, failed, hidden, busy, reload, setState, extend, remind, markPaid, markSent } = useToday()
  const [dialog, setDialog] = useState<Dialog>(null)

  if (!list) return failed ? <LoadError onRetry={() => void reload()} /> : <TodaySkeleton />

  const handlers: TaskHandlers = {
    onAction: (task: TodayTask, action: ActionSpec) => {
      if (action.kind === 'extend') void extend(task)
      else if (action.kind === 'paid' || action.kind === 'remind') setDialog({ kind: action.kind, task })
    },
    onSnooze: (task, until) => void setState(task, 'snooze', until),
    onDismiss: (task) => void setState(task, 'dismiss'),
  }
  const closeDialog = () => setDialog(null)

  const fresh = list.tasks.filter((t) => !t.older)
  const older = list.tasks.filter((t) => t.older && !hidden[taskId(t)]?.gone)
  const remaining = fresh.filter((t) => !hidden[taskId(t)]).length
  const [lead, ...rest] = fresh.filter((t) => !hidden[taskId(t)]?.gone)
  const snoozed = list.snoozed > 0 ? `${list.snoozed} set aside` : null
  const firstName = profile?.display_name?.trim().split(/\s+/)[0]
  const now = new Date()

  return (
    <div className="mx-auto max-w-4xl">
      <header>
        <p className="text-sm text-white/70">
          {greeting(now)}
          {firstName ? `, ${firstName}` : ''} · {longDate(now)}
        </p>
        <div className="mt-2 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <h1 className="text-white">
            {remaining > 0 ? (
              <>
                <span className="text-6xl font-semibold tabular-nums tracking-tighter">{remaining}</span>{' '}
                <span className="ml-1 text-2xl font-medium tracking-tight">
                  {plural(remaining, 'thing needs you', 'things need you')}
                </span>
              </>
            ) : (
              <span className="text-3xl font-semibold tracking-tight sm:text-4xl">
                {older.length > 0 ? 'Nothing new needs you' : 'Nothing needs you right now'}
              </span>
            )}
          </h1>
          <Link href="/enquiries?new=1" className={`btn-secondary inline-flex min-h-11 items-center gap-2 text-sm ${focusRing}`}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            New job
          </Link>
        </div>
        {remaining === 0 && list.on_track > 0 && (
          <p className="mt-3 text-lg text-white/70">
            {list.on_track} {plural(list.on_track, 'job is', 'jobs are')} on track.
          </p>
        )}
        <div className="mt-2">
          <SummaryLine counts={list.counts} />
        </div>
      </header>

      {failed && loadedAt && (
        <p role="status" className="mt-2 text-sm text-amber-300">
          Could not refresh. This list is from {clockTime(loadedAt)}.{' '}
          <button type="button" onClick={() => void reload()} className={`min-h-11 rounded underline ${focusRing}`}>
            Try again
          </button>
        </p>
      )}

      {lead || older.length > 0 ? (
        <div className="mt-6 space-y-10">
          {lead && (
            <Collapse key={taskId(lead)} leaving={!!hidden[taskId(lead)]}>
              <TaskCard task={lead} lead busy={busy === taskId(lead)} {...handlers} />
            </Collapse>
          )}
          {GROUPS.map((group) => (
            <TaskGroup
              key={group.title}
              title={group.title}
              tasks={rest.filter((t) => group.keys.includes(t.key))}
              hidden={hidden}
              busy={busy}
              {...handlers}
            />
          ))}
          {older.length > 0 && (
            <OlderSection
              tasks={older}
              hidden={hidden}
              busy={busy}
              marking={busy === BULK}
              onMarkSent={markSent}
              {...handlers}
            />
          )}
          <p className="pb-6 text-sm text-white/60">
            {['Everything else is on track', `${list.on_track} ${plural(list.on_track, 'job', 'jobs')}`, snoozed]
              .filter(Boolean)
              .join(' · ')}
          </p>
        </div>
      ) : (
        <div className="flex flex-col items-center py-20">
          <Bridge className="w-full max-w-xs text-white/40" />
          {snoozed && <p className="mt-6 text-sm text-white/60">{snoozed}</p>}
        </div>
      )}

      {dialog?.kind === 'paid' && (
        <MarkPaidDialog
          task={dialog.task}
          busy={busy === taskId(dialog.task)}
          onCancel={closeDialog}
          onConfirm={async (method) => {
            await markPaid(dialog.task, method)
            closeDialog()
          }}
        />
      )}
      <ConfirmDialog
        open={dialog?.kind === 'remind'}
        title="Send a reminder?"
        message={`Email ${dialog?.task.customer || 'the customer'} a short reminder with a link to their quote?`}
        confirmLabel="Send reminder"
        busy={!!dialog && busy === taskId(dialog.task)}
        onCancel={closeDialog}
        onConfirm={async () => {
          if (!dialog) return
          await remind(dialog.task)
          closeDialog()
        }}
      />
    </div>
  )
}
