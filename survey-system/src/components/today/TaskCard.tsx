'use client'

import Link from 'next/link'
import { AlertTriangle } from 'lucide-react'
import type { TodayTask } from '@/lib/today'
import type { SnoozeChoice } from '@/lib/today-rules'
import { taskActions, type ActionSpec } from './actions'
import { focusRing, money } from './format'
import { TaskMenu } from './TaskMenu'

export interface TaskHandlers {
  onAction: (task: TodayTask, action: ActionSpec) => void
  onSnooze: (task: TodayTask, until: SnoozeChoice) => void
  onDismiss: (task: TodayTask) => void
}

interface TaskCardProps extends TaskHandlers {
  task: TodayTask
  lead?: boolean
  busy: boolean
}

function Primary({ action, lead, busy, onClick }: {
  action: ActionSpec
  lead: boolean
  busy: boolean
  onClick: () => void
}) {
  const className = `${lead ? 'btn-primary' : 'btn-secondary'} inline-flex min-h-11 items-center justify-center whitespace-nowrap text-sm tabular-nums ${focusRing}`
  if (action.kind === 'link') return <Link href={action.href} className={className}>{action.label}</Link>
  if (action.kind === 'call') return <a href={action.href} className={className}>{action.label}</a>
  return (
    <button type="button" className={className} disabled={busy} onClick={onClick}>
      {busy ? 'Working...' : action.label}
    </button>
  )
}

function Reason({ task, lead }: { task: TodayTask; lead: boolean }) {
  const attention = task.tone === 'attention'
  return (
    <p
      className={`flex items-start gap-1.5 ${lead ? 'mt-3 text-base' : 'mt-1 text-sm'} ${
        attention ? 'text-amber-300' : 'text-white/80'
      }`}
    >
      {attention && <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />}
      <span>{task.reason}</span>
    </p>
  )
}

export function TaskCard({ task, lead = false, busy, onAction, onSnooze, onDismiss }: TaskCardProps) {
  const { primary, menu } = taskActions(task)
  const name = task.customer || 'No name'
  const detail = [task.address, task.job_number].filter(Boolean).join(' · ')

  const amount = task.money && (
    <div className="shrink-0 text-right">
      <p className={`font-semibold tabular-nums tracking-tight text-white ${lead ? 'text-3xl' : 'text-lg'}`}>
        {money(task.money.amount)}
      </p>
      <p className="text-xs text-white/60">{task.money.label}</p>
    </div>
  )
  const moreMenu = (
    <TaskMenu
      name={name}
      actions={menu}
      onAction={(a) => onAction(task, a)}
      onSnooze={(until) => onSnooze(task, until)}
      onDismiss={() => onDismiss(task)}
    />
  )
  const button = <Primary action={primary} lead={lead} busy={busy} onClick={() => onAction(task, primary)} />
  const data = { 'data-task-key': task.key, 'data-enquiry-id': task.enquiry_id }

  if (lead) {
    return (
      <article {...data} className="rounded-2xl border border-white/10 bg-white/[0.04] p-5 sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <h2 className="break-words text-2xl font-semibold tracking-tight text-white">{name}</h2>
            <p className="mt-1 break-words text-sm text-white/60">{detail}</p>
            <Reason task={task} lead />
          </div>
          {amount && <div className="self-start [&>div]:text-left sm:[&>div]:text-right">{amount}</div>}
        </div>
        <div className="mt-6 flex items-center justify-between gap-3">
          {button}
          {moreMenu}
        </div>
      </article>
    )
  }

  return (
    <article {...data} className="flex flex-col gap-3 py-4 md:flex-row md:items-center md:gap-5">
      <div className="flex min-w-0 flex-1 items-start justify-between gap-4 md:items-center">
        <div className="min-w-0 flex-1">
          <h3 className="break-words text-base font-semibold text-white">{name}</h3>
          <p className="break-words text-sm text-white/60">{detail}</p>
          <Reason task={task} lead={false} />
        </div>
        {amount}
      </div>
      <div className="flex items-center justify-between gap-2 md:shrink-0 md:justify-end">
        <div className="md:flex md:w-48 md:justify-end">{button}</div>
        {moreMenu}
      </div>
    </article>
  )
}
