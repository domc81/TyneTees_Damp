// What the job page says and offers. Pure: no I/O, `now` is always passed in.

import { dayMonth, longDate, money } from '../components/today/format'
import { londonDate } from './london-date'
import { ENQUIRY_STATUS_LABELS } from './status-labels'
import { isUnansweredQuote } from './today-rules'

export interface JobSurvey {
  id: string
  number: string
  completed: boolean
}

export interface JobQuotation {
  id: string
  number: string
  version: number
  status: string
  total: number
  deposit: number
  valid_until: string | null
  sent_at: string | null
  first_viewed_at: string | null
  accepted_at: string | null
  declined_at: string | null
  responded_at: string | null
}

export interface JobPayment {
  id: string
  type: 'survey_fee' | 'deposit'
  amount: number
  status: string
  method: string | null
  paid_at: string | null
  created_at: string
}

export interface JobPageData {
  job: {
    enquiry_id: string
    job_number: string
    status: string
    customer: string
    address: string
    phone: string | null
    email: string | null
    problem: string | null
    notes: string | null
    source: string | null
    created_at: string
    status_changed_at: string | null
    won_at: string | null
    hold_reason: string | null
    hold_note: string | null
    loss_reason: string | null
  }
  survey: JobSurvey | null
  other_surveys: JobSurvey[]
  booking: { date: string; start_time: string; status: string; surveyor: string | null } | null
  quotation: JobQuotation | null
  earlier_quotations: JobQuotation[]
  report: { id: string; status: string; sent_at: string | null; first_viewed_at: string | null; view_count: number } | null
  payments: JobPayment[]
  history: { id: string; title: string; created_at: string; who: string | null }[]
  reminder: { allowed: boolean; reminded_today: boolean }
}

const STEPS = ['new', 'booked', 'survey_complete', 'sent', 'won', 'closed'] as const

// Old stage names still found on a few jobs
const ALIASES: Record<string, string> = {
  contacted: 'new',
  assigned: 'new',
  survey_booked: 'booked',
  completed: 'survey_complete',
  quoted: 'sent',
  handed_over: 'closed',
}

const stageOf = (status: string) => ALIASES[status] ?? status
const label = (status: string) => ENQUIRY_STATUS_LABELS[status] ?? 'Old stage'

export interface Rail {
  steps: { key: string; label: string; state: 'past' | 'current' | 'future' }[]
  /** Set when the job is off the six steps; it carries the current marker instead */
  marker: string | null
}

/** How far a job off the rail had got. */
function reached(data: JobPageData): number {
  if (data.job.won_at) return 4
  if (data.quotation?.sent_at) return 3
  if (data.survey?.completed) return 2
  return data.booking ? 1 : 0
}

export function buildRail(data: JobPageData): Rail {
  const { status } = data.job
  const awaiting = status === 'awaiting_payment'
  const current = awaiting ? 0 : STEPS.indexOf(stageOf(status) as (typeof STEPS)[number])
  const done = current === -1 ? reached(data) : current - 1
  return {
    steps: STEPS.map((key, i) => ({
      key,
      label: label(awaiting && i === 0 ? status : key),
      state: i === current ? 'current' : i <= done ? 'past' : 'future',
    })),
    marker: current === -1 ? label(status) : null,
  }
}

export type JobAction =
  | { kind: 'link'; label: string; href: string }
  | { kind: 'call'; label: string; href: string }
  | { kind: 'paid'; label: string; payment: JobPayment }
  | { kind: 'remind'; label: string }

export const detailsHref = (enquiryId: string) => `/enquiries?highlight=${enquiryId}`
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`

const isAccepted = (q: JobQuotation | null) => !!q && (q.status === 'accepted' || !!q.accepted_at)
const isDeclined = (q: JobQuotation | null) => !!q && (q.status === 'declined' || !!q.declined_at)

const pending = (data: JobPageData, type: JobPayment['type']) =>
  data.payments.find((p) => p.type === type && p.status === 'pending') ?? null

export function jobActions(data: JobPageData): { primary: JobAction; secondary: JobAction | null } {
  const { job, survey, quotation } = data
  const link = (text: string, href: string): JobAction => ({ kind: 'link', label: text, href })
  const details = (text = 'Open job details') => link(text, detailsHref(job.enquiry_id))
  const book = link('Book survey', `/enquiries?book=${job.enquiry_id}`)
  const deposit = pending(data, 'deposit')
  const markDeposit: JobAction | null = deposit && { kind: 'paid', label: 'Mark deposit paid', payment: deposit }
  const answered = () => markDeposit ?? details('Update stage')
  const only = (primary: JobAction) => ({ primary, secondary: null })

  switch (stageOf(job.status)) {
    case 'new':
      return only(book)
    case 'awaiting_payment': {
      const fee = pending(data, 'survey_fee')
      return only(fee ? { kind: 'paid', label: 'Mark fee paid', payment: fee } : details())
    }
    case 'booked':
      return only(survey ? link('Open survey', `/surveys/${survey.id}`) : book)
    case 'survey_complete':
      if (!survey) return only(details())
      if (isAccepted(quotation)) return only(answered())
      // Sent before the stage was tracked: only the stage is wrong
      if (quotation?.sent_at) return only(details('Update stage'))
      return only(link('Review and send', `/jobs/${job.enquiry_id}/review`))
    case 'sent': {
      if (isAccepted(quotation)) return only(answered())
      if (isDeclined(quotation)) return only(details('Update stage'))
      if (quotation && isUnansweredQuote(quotation) && data.reminder.allowed) {
        return only({ kind: 'remind', label: 'Send reminder' })
      }
      return only(job.phone ? { kind: 'call', label: 'Call customer', href: telHref(job.phone) } : details())
    }
    case 'won':
      return {
        primary: survey ? link('Open handover', `/survey/${survey.id}/handover`) : details(),
        secondary: markDeposit,
      }
    case 'closed':
      return only(survey ? link('View handover pack', `/survey/${survey.id}/handover`) : details())
    case 'on_hold':
      return only(details('Take off hold'))
    case 'lost':
      return only(details('Reopen job'))
    default:
      return only(details())
  }
}

function visit(data: JobPageData, now: Date): string {
  const b = data.booking!
  const verb = b.date < londonDate(now) ? 'was' : 'is'
  const who = b.surveyor ? ` with ${b.surveyor}` : ''
  return `Survey ${verb} on ${longDate(b.date)} at ${b.start_time.slice(0, 5)}${who}.`
}

const sentenceEnd = (text: string) => text.trim().replace(/\.+$/, '') + '.'

/** One plain sentence or two: where the job stands. */
export function jobSentence(data: JobPageData, now: Date): string {
  const { job, survey, quotation: q, booking } = data
  const changed = job.status_changed_at ?? job.created_at
  const deposit = pending(data, 'deposit')
  const owed = deposit ? ` The deposit of ${money(deposit.amount)} is not paid yet.` : ''
  const accepted = () =>
    `The customer accepted the quote${q!.accepted_at ? ` on ${dayMonth(q!.accepted_at)}` : ''}.${owed}`

  switch (stageOf(job.status)) {
    case 'new':
      return `New job, waiting since ${longDate(changed)}.`
    case 'awaiting_payment': {
      const fee = pending(data, 'survey_fee')
      const first = fee ? `The survey fee of ${money(fee.amount)} is not paid.` : 'There is no unpaid fee recorded.'
      return booking ? `${first} ${visit(data, now)}` : first
    }
    case 'booked':
      if (!survey) return 'There is no survey for this job yet.'
      return booking ? visit(data, now) : 'Marked as booked, but no survey date is set.'
    case 'survey_complete':
      if (!survey) return 'Marked as surveyed, but there is no survey for this job.'
      if (isAccepted(q)) return accepted()
      if (q?.sent_at) return `Quote sent on ${dayMonth(q.sent_at)}.`
      return `Surveyed on ${longDate(changed)}. The quote has not been sent.`
    case 'sent': {
      if (isAccepted(q)) return accepted()
      if (isDeclined(q)) {
        return `The customer declined the quote${q!.declined_at ? ` on ${dayMonth(q!.declined_at)}` : ''}.`
      }
      if (!q?.sent_at) return 'Marked as sent, but no sent quote is recorded.'
      const opened = q.first_viewed_at ? `Opened on ${dayMonth(q.first_viewed_at)}.` : 'Not opened yet.'
      const runsOut =
        q.valid_until && q.valid_until < londonDate(now) ? ` It ran out on ${dayMonth(q.valid_until)}.` : ''
      const chased = data.reminder.reminded_today ? ' A reminder has already gone today.' : ''
      return `Quote sent on ${dayMonth(q.sent_at)}. ${opened}${runsOut}${chased}`
    }
    case 'won':
      return `Won on ${dayMonth(job.won_at ?? changed)}.${owed || ' Get the handover pack ready.'}`
    case 'closed':
      return 'Handed over. Nothing more to do.'
    case 'on_hold': {
      const why = [job.hold_reason, job.hold_note].filter(Boolean).map((t) => sentenceEnd(t!)).join(' ')
      return why ? `On hold. ${why}` : 'On hold. No reason was recorded.'
    }
    case 'lost':
      return job.loss_reason ? `Lost. ${sentenceEnd(job.loss_reason)}` : 'Lost. No reason was recorded.'
    default:
      return 'This job is at an old stage. Open the details to set a current one.'
  }
}

export interface Headline {
  value: string
  caption: string
}

/** The one large figure, or nothing. Never a zero. */
export function jobHeadline(data: JobPageData): Headline | null {
  const { quotation: q, booking, job } = data
  if (q && q.total > 0) {
    return { value: money(q.total), caption: q.sent_at ? 'Quote, inc. VAT' : 'Quote, inc. VAT, not sent yet' }
  }
  if (stageOf(job.status) === 'booked' && booking) {
    return { value: dayMonth(booking.date), caption: `Survey date, ${booking.start_time.slice(0, 5)}` }
  }
  const fee = data.payments.find((p) => p.type === 'survey_fee' && (p.status === 'pending' || p.status === 'paid'))
  if (fee && fee.amount > 0) {
    return { value: money(fee.amount), caption: fee.status === 'paid' ? 'Survey fee, paid' : 'Survey fee, not paid' }
  }
  return null
}
