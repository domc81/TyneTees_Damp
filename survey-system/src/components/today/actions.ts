// Which one button a task gets, and what else sits in its menu.

import type { TodayTask } from '@/lib/today'

export type ActionSpec =
  | { kind: 'link'; label: string; href: string }
  | { kind: 'call'; label: string; href: string }
  | { kind: 'paid' | 'extend' | 'remind'; label: string }

export const jobHref = (task: TodayTask) => `/jobs/${task.enquiry_id}`

export function taskActions(task: TodayTask): { primary: ActionSpec; menu: ActionSpec[] } {
  const openJob: ActionSpec = { kind: 'link', label: 'Open job', href: jobHref(task) }
  const call: ActionSpec | null = task.phone
    ? { kind: 'call', label: `Call ${task.phone}`, href: `tel:${task.phone.replace(/[^\d+]/g, '')}` }
    : null
  const remind: ActionSpec | null = task.can_remind ? { kind: 'remind', label: 'Send reminder' } : null

  const pick = (primary: ActionSpec | null, ...others: (ActionSpec | null)[]) => {
    const main = primary ?? openJob
    const menu = others.filter((a): a is ActionSpec => a !== null && a !== main)
    if (main !== openJob) menu.push(openJob)
    return { primary: main, menu }
  }

  switch (task.key) {
    case 'book':
      return pick({ kind: 'link', label: 'Book survey', href: `/enquiries?book=${task.enquiry_id}` }, call)
    case 'fee':
      return pick(task.payment_id ? { kind: 'paid', label: 'Mark paid' } : null, call)
    case 'review_send':
      // A quote that already went out has nothing to review
      return task.already_sent
        ? pick(null)
        : pick({ kind: 'link', label: 'Review and send', href: `/jobs/${task.enquiry_id}/review` })
    case 'expiring':
      return pick(task.quotation_id ? { kind: 'extend', label: 'Extend quote' } : null, call, remind)
    case 'chase_unviewed':
      return remind ? pick(remind, call) : pick(call)
    case 'chase_viewed':
      return call ? pick(call, remind) : pick(remind)
    case 'handover':
      return pick(
        task.survey_id
          ? { kind: 'link', label: 'Open handover', href: `/survey/${task.survey_id}/handover` }
          : null
      )
    default:
      return pick(null, call)
  }
}
