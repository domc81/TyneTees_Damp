// Which quotations may be reminded. Pure: no I/O.

import { daysBetween, londonDate } from './london-date'
import { isUnansweredQuote, type TaskQuotation } from './today-rules'

export interface ReminderRow {
  reminder_key: string
  sent_at: string | null
  created_at: string
}

export interface ReminderSubject {
  quotation: TaskQuotation & { id: string }
  enquiry_status: string
  email: string | null
  reminders: ReminderRow[]
}

export function parseChaserDays(value: unknown): number[] | null {
  if (!Array.isArray(value) || value.length === 0) return null
  if (!value.every((d) => Number.isInteger(d) && d > 0)) return null
  return Array.from(new Set(value as number[])).sort((a, b) => a - b)
}

/** Step d covers days d to d+3, cut short by the next step, so old quotes are never picked up. */
export function reminderStep(daysSinceSent: number, steps: number[]): number | null {
  const index = steps.findIndex((d, i) => {
    const end = Math.min(d + 3, (steps[i + 1] ?? Infinity) - 1)
    return daysSinceSent >= d && daysSinceSent <= end
  })
  return index === -1 ? null : steps[index]
}

/** An unsent claim counts too: it is a send in flight. */
export function remindedToday(reminders: ReminderRow[], now: Date): boolean {
  const today = londonDate(now)
  return reminders.some((r) => londonDate(r.sent_at ?? r.created_at) === today)
}

/** Why a reminder must not go, as a sentence for the office, or null if it may. */
export function reminderBlocker(subject: ReminderSubject, now: Date): string | null {
  const q = subject.quotation
  if (q.accepted_at || q.declined_at || q.responded_at || q.status === 'accepted' || q.status === 'declined') {
    return 'The customer has already answered this quote.'
  }
  if (!isUnansweredQuote(q) || !q.sent_at || subject.enquiry_status !== 'sent') {
    return 'This quote has not been sent, or the job has moved on.'
  }
  if (!q.valid_until || q.valid_until < londonDate(now)) return 'This quote has run out. Extend it first.'
  if (!subject.email) return 'There is no email address for this customer.'
  return null
}

export const autoReminderKey = (step: number) => `auto:${step}`
export const manualReminderKey = (now: Date) => `manual:${londonDate(now)}`

export function findCandidates(
  subjects: ReminderSubject[],
  steps: number[],
  now: Date
): { quotation_id: string; step: number }[] {
  const today = londonDate(now)
  const out: { quotation_id: string; step: number }[] = []
  for (const subject of subjects) {
    if (reminderBlocker(subject, now) || remindedToday(subject.reminders, now)) continue
    const step = reminderStep(daysBetween(londonDate(subject.quotation.sent_at!), today), steps)
    if (step === null) continue
    if (subject.reminders.some((r) => r.reminder_key === autoReminderKey(step))) continue
    out.push({ quotation_id: subject.quotation.id, step })
  }
  return out
}
