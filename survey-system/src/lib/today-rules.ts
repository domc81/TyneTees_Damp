// The rules behind the Today list. Pure: no I/O, `now` is always passed in.

import { addDays, dayLabel, daysBetween, londonDate, londonInstant, londonTime, onDay, weekday } from './london-date'

/** In priority order. */
export const TASK_KEYS = [
  'fee', 'expiring', 'review_send', 'chase_viewed', 'chase_unviewed', 'handover', 'book', 'survey_today',
] as const
export type TaskKey = (typeof TASK_KEYS)[number]

export type DocumentsState = 'ready' | 'running' | 'failed' | 'missing'
export type SnoozeChoice = 'tomorrow' | 'three_days' | 'next_week'

export interface TaskQuotation {
  status: string
  sent_at: string | null
  first_viewed_at: string | null
  valid_until: string | null
  accepted_at: string | null
  declined_at: string | null
  responded_at: string | null
}

export interface TaskJob {
  view: 'office' | 'surveyor'
  status: string
  created_at: string
  status_changed_at: string | null
  won_at: string | null
  quotation: TaskQuotation | null
  booking: { date: string; start_time: string } | null
  fee_created_at: string | null
  /** The signed-in surveyor has a live booking for this job dated today. */
  own_booking_today: boolean
}

export function isUnansweredQuote(q: TaskQuotation): boolean {
  return (q.status === 'sent' || q.status === 'viewed') && !q.accepted_at && !q.declined_at && !q.responded_at
}

/** The same London time on the next working day; a weekend start counts from Monday 00:00. */
export function bookingDeadline(since: string): Date {
  let date = londonDate(since)
  let time = londonTime(since)
  while (weekday(date) === 0 || weekday(date) === 6) {
    date = addDays(date, 1)
    time = '00:00:00'
  }
  do {
    date = addDays(date, 1)
  } while (weekday(date) === 0 || weekday(date) === 6)
  return londonInstant(date, time)
}

export type AlreadySent = 'open' | 'accepted' | 'declined'

/** A quote waiting on "review and send" that in fact went out already, and where it stands. */
export function alreadySent(key: TaskKey, q: TaskQuotation | null): AlreadySent | null {
  if (key !== 'review_send' || !q?.sent_at) return null
  if (q.status === 'accepted' || q.accepted_at) return 'accepted'
  if (q.status === 'declined' || q.declined_at) return 'declined'
  return isUnansweredQuote(q) ? 'open' : null
}

/** Tasks with a date of their own are never backlog. */
const ALWAYS_FRESH: TaskKey[] = ['fee', 'expiring', 'survey_today']
const OLDER_AFTER_DAYS = 30

export function taskAge(
  task: { key: TaskKey; since: string; quotation: TaskQuotation | null },
  now: Date
): 'fresh' | 'older' {
  if (task.key === 'review_send' && task.quotation?.sent_at) return 'older'
  if (ALWAYS_FRESH.includes(task.key)) return 'fresh'
  return daysBetween(londonDate(task.since), londonDate(now)) > OLDER_AFTER_DAYS ? 'older' : 'fresh'
}

/** Whether "Mark as sent" may move this job, judged on what the database says now. */
export function canMarkSent(
  job: { status: string } | null,
  q: TaskQuotation | null
): { ok: true } | { ok: false; reason: string } {
  const no = (reason: string) => ({ ok: false as const, reason })
  if (!job) return no('This job could not be found.')
  if (job.status !== 'survey_complete') return no('It has already moved on.')
  if (!q) return no('It has no quote.')
  if (!q.sent_at) return no('Its quote has not been sent.')
  if (q.status === 'accepted' || q.accepted_at) return no('The customer has already said yes.')
  if (q.status === 'declined' || q.declined_at) return no('The customer has already said no.')
  if (!isUnansweredQuote(q)) return no('Its quote is no longer open.')
  return { ok: true }
}

export function matchTask(job: TaskJob, now: Date): TaskKey | null {
  if (['on_hold', 'lost', 'closed'].includes(job.status)) return null
  if (job.view === 'surveyor') return job.own_booking_today ? 'survey_today' : null

  const today = londonDate(now)
  const daysSince = (iso: string) => daysBetween(londonDate(iso), today)
  const since = job.status_changed_at ?? job.created_at

  switch (job.status) {
    case 'awaiting_payment': {
      const soon = job.booking !== null && daysBetween(today, job.booking.date) <= 3
      const overdue = job.fee_created_at !== null && daysSince(job.fee_created_at) > 3
      return soon || overdue ? 'fee' : null
    }
    case 'sent': {
      const q = job.quotation
      if (!q || !isUnansweredQuote(q)) return null
      if (q.valid_until) {
        const left = daysBetween(today, q.valid_until)
        if (left >= 0 && left <= 5) return 'expiring'
      }
      if (q.first_viewed_at) return daysSince(q.first_viewed_at) >= 5 ? 'chase_viewed' : null
      return q.sent_at && daysSince(q.sent_at) >= 3 ? 'chase_unviewed' : null
    }
    case 'survey_complete':
      return 'review_send'
    case 'won':
      return daysSince(job.won_at ?? since) >= 1 ? 'handover' : null
    case 'new':
      return now.getTime() > bookingDeadline(since).getTime() ? 'book' : null
    default:
      return null
  }
}

export interface TaskState {
  snoozed_until: string | null
  dismissed_at: string | null
}

export function isHidden(state: TaskState | undefined, statusChangedAt: string | null, now: Date): boolean {
  if (!state) return false
  if (state.snoozed_until && Date.parse(state.snoozed_until) > now.getTime()) return true
  if (!state.dismissed_at) return false
  return !statusChangedAt || Date.parse(state.dismissed_at) > Date.parse(statusChangedAt)
}

export function snoozeUntil(choice: SnoozeChoice, now: Date): Date {
  const today = londonDate(now)
  const days =
    choice === 'tomorrow' ? 1 : choice === 'three_days' ? 3 : (8 - weekday(today)) % 7 || 7
  return londonInstant(addDays(today, days), '07:00:00')
}

/** Most recent survey, preferring a completed one. */
export function pickSurvey<T extends { survey_completed: boolean | null; created_at: string }>(surveys: T[]): T | null {
  const completed = surveys.filter((s) => s.survey_completed)
  const pool = completed.length > 0 ? completed : surveys
  return pool.reduce<T | null>((best, s) => (!best || s.created_at > best.created_at ? s : best), null)
}

export function latestQuotation<T extends { version: number }>(quotations: T[]): T | null {
  return quotations.reduce<T | null>((best, q) => (!best || q.version > best.version ? q : best), null)
}

export interface ReasonContext {
  documents: DocumentsState | null
  documents_error: string | null
}

const daysAgo = (n: number) => `${n} ${n === 1 ? 'day' : 'days'} ago`

export function describeTask(
  key: TaskKey,
  job: TaskJob,
  ctx: ReasonContext,
  now: Date
): { reason: string; tone: 'attention' | 'normal'; since: string } {
  const today = londonDate(now)
  const changed = job.status_changed_at ?? job.created_at
  const q = job.quotation
  const ago = (iso: string) => daysAgo(daysBetween(londonDate(iso), today))
  const normal = (reason: string, since: string) => ({ reason, since, tone: 'normal' as const })

  switch (key) {
    case 'fee': {
      const since = job.fee_created_at ?? changed
      if (!job.booking) return normal(`The survey fee was asked for ${ago(since)} and is not paid.`, since)
      const verb = job.booking.date < today ? 'was' : 'is'
      return normal(`Survey ${verb} ${onDay(job.booking.date, today)} and the fee is not paid.`, since)
    }
    case 'expiring':
      return normal(`Quote runs out ${onDay(q!.valid_until!, today)}.`, q!.sent_at ?? changed)
    case 'review_send': {
      if (q?.sent_at) {
        const answer = alreadySent(key, q)
        if (answer === 'accepted' || answer === 'declined') {
          const when = (answer === 'accepted' ? q.accepted_at : q.declined_at) ?? q.responded_at ?? q.sent_at
          return normal(`Customer said ${answer === 'accepted' ? 'yes' : 'no'} ${onDay(londonDate(when), today)}.`, changed)
        }
        return normal(`Quote already sent ${onDay(londonDate(q.sent_at), today)}.`, changed)
      }
      if (ctx.documents === 'failed') {
        const error = ctx.documents_error?.trim().replace(/\.$/, '')
        return {
          reason: error ? `${error}.` : 'The quote and report could not be prepared.',
          since: changed,
          tone: 'attention',
        }
      }
      if (ctx.documents === 'running') return normal('The quote and report are being prepared.', changed)
      const surveyed = `Surveyed ${dayLabel(londonDate(changed), today)}.`
      return normal(
        ctx.documents === 'ready'
          ? `${surveyed} Quote and report are ready to check.`
          : `${surveyed} No quote or report yet.`,
        changed
      )
    }
    case 'chase_viewed':
      return normal(`Opened the quote ${ago(q!.first_viewed_at!)}, no answer yet.`, q!.first_viewed_at!)
    case 'chase_unviewed':
      return normal(`Quote sent ${ago(q!.sent_at!)} and not opened yet.`, q!.sent_at!)
    case 'handover': {
      const since = job.won_at ?? changed
      return normal(`Won ${onDay(londonDate(since), today)}. Handover pack not done.`, since)
    }
    case 'book':
      return normal(`New job, waiting since ${dayLabel(londonDate(changed), today)}.`, changed)
    case 'survey_today': {
      const time = job.booking!.start_time.slice(0, 5)
      return normal(`Survey today at ${time}.`, londonInstant(job.booking!.date, job.booking!.start_time).toISOString())
    }
  }
}

export function sortTasks<T extends { key: TaskKey; tone: string; since: string }>(tasks: T[]): T[] {
  return [...tasks].sort(
    (a, b) =>
      Number(b.tone === 'attention') - Number(a.tone === 'attention') ||
      TASK_KEYS.indexOf(a.key) - TASK_KEYS.indexOf(b.key) ||
      Date.parse(b.since) - Date.parse(a.since)
  )
}
