// Server-side only: reads what the Today rules need, in batches.

import type { SupabaseClient } from '@supabase/supabase-js'
import { londonDate } from './london-date'
import { groupBy, readAll, readIn, type Caller } from './office-db'
import { reminderBlocker, remindedToday, type ReminderRow } from './quote-reminder-rules'
import {
  alreadySent, describeTask, isHidden, isUnansweredQuote, latestQuotation, matchTask, pickSurvey, sortTasks, taskAge,
  type AlreadySent,
  type DocumentsState, type TaskJob, type TaskKey, type TaskQuotation, type TaskState,
} from './today-rules'

export interface TodayTask {
  key: TaskKey
  enquiry_id: string
  survey_id: string | null
  job_number: string
  customer: string
  address: string
  phone: string | null
  reason: string
  tone: 'attention' | 'normal'
  money: { amount: number; label: string } | null
  since: string
  quotation_id: string | null
  payment_id: string | null
  booking: { date: string; start_time: string } | null
  documents: DocumentsState | null
  can_remind: boolean
  /** Long-standing: listed under "Older", not counted as needing attention today */
  older: boolean
  already_sent: AlreadySent | null
}

export interface TodayList {
  tasks: TodayTask[]
  on_track: number
  snoozed: number
  counts: {
    to_book: number
    to_send: number
    awaiting_reply: number
    awaiting_reply_value: number
    surveys_today: number
  }
}

const OPEN_STATUSES = ['new', 'awaiting_payment', 'booked', 'survey_complete', 'sent', 'won']
const DEAD_BOOKINGS = ['cancelled', 'completed', 'no_show']

interface EnquiryRow {
  id: string
  enquiry_number: string
  status: string
  created_at: string
  status_changed_at: string | null
  won_at: string | null
  client_name: string | null
  client_phone: string | null
  site_address_1: string | null
  site_postcode: string | null
}
interface SurveyRow {
  id: string
  enquiry_id: string | null
  customer_id: string | null
  project_number: string | null
  survey_completed: boolean | null
  created_at: string
}
type QuotationRow = TaskQuotation & { id: string; survey_id: string; version: number; total_incl_vat: number }
interface BookingRow {
  id: string
  survey_id: string
  surveyor_id: string
  booking_date: string
  start_time: string
  status: string
}
interface PaymentRow {
  id: string
  booking_id: string
  amount: number
  created_at: string
}

const ENQUIRY_COLUMNS =
  'id, enquiry_number, status, created_at, status_changed_at, won_at, client_name, client_phone, site_address_1, site_postcode'
const SURVEY_COLUMNS = 'id, enquiry_id, customer_id, project_number, survey_completed, created_at'
const BOOKING_COLUMNS = 'id, survey_id, surveyor_id, booking_date, start_time, status'

export async function loadToday(db: SupabaseClient, profile: Caller, now: Date): Promise<TodayList> {
  const view: TaskJob['view'] = profile.role === 'surveyor' ? 'surveyor' : 'office'
  const today = londonDate(now)

  let enquiries: EnquiryRow[]
  let surveys: SurveyRow[]
  let bookings: BookingRow[]

  if (view === 'surveyor') {
    bookings = await readAll<BookingRow>('survey_bookings', (from, to) =>
      db.from('survey_bookings').select(BOOKING_COLUMNS)
        .eq('surveyor_id', profile.id).eq('booking_date', today)
        .order('start_time').order('id').range(from, to)
    )
    bookings = bookings.filter((b) => b.survey_id && !DEAD_BOOKINGS.includes(b.status))
    const booked = await readIn<SurveyRow>('surveys', bookings.map((b) => b.survey_id), (ids, from, to) =>
      db.from('surveys').select(SURVEY_COLUMNS).in('id', ids).order('id').range(from, to)
    )
    // The booking names the survey, so no "most recent survey" choice here.
    surveys = booked.filter((s) => s.enquiry_id)
    enquiries = await readIn<EnquiryRow>('enquiries', surveys.map((s) => s.enquiry_id!), (ids, from, to) =>
      db.from('enquiries').select(ENQUIRY_COLUMNS).in('id', ids).in('status', OPEN_STATUSES).order('id').range(from, to)
    )
  } else {
    enquiries = await readAll<EnquiryRow>('enquiries', (from, to) =>
      db.from('enquiries').select(ENQUIRY_COLUMNS).in('status', OPEN_STATUSES).order('id').range(from, to)
    )
    surveys = await readIn<SurveyRow>('surveys', enquiries.map((e) => e.id), (ids, from, to) =>
      db.from('surveys').select(SURVEY_COLUMNS).in('enquiry_id', ids).order('id').range(from, to)
    )
    bookings = await readIn<BookingRow>('survey_bookings', surveys.map((s) => s.id), (ids, from, to) =>
      db.from('survey_bookings').select(BOOKING_COLUMNS).in('survey_id', ids).neq('status', 'cancelled')
        .order('id').range(from, to)
    )
  }

  const surveysByEnquiry = groupBy(surveys, (s) => s.enquiry_id ?? '')
  const chosen = new Map<string, SurveyRow>()
  for (const e of enquiries) {
    const survey = pickSurvey(surveysByEnquiry.get(e.id) ?? [])
    if (survey) chosen.set(e.id, survey)
  }
  const chosenSurveys = Array.from(chosen.values())
  const surveyIds = chosenSurveys.map((s) => s.id)
  const statusOf = new Map(enquiries.map((e) => [e.id, e.status]))
  const inStatus = (status: string) => chosenSurveys.filter((s) => statusOf.get(s.enquiry_id!) === status)
  const reviewIds = view === 'office' ? inStatus('survey_complete').map((s) => s.id) : []
  const sentSurveys = view === 'office' ? inStatus('sent') : []

  const [quotations, payments, states, documents, reports, customers] = await Promise.all([
    view === 'office'
      ? readIn<QuotationRow>('quotations', surveyIds, (ids, from, to) =>
          db.from('quotations')
            .select('id, survey_id, version, status, sent_at, first_viewed_at, valid_until, accepted_at, declined_at, responded_at, total_incl_vat')
            .in('survey_id', ids).order('id').range(from, to))
      : [],
    view === 'office'
      ? readIn<PaymentRow>('payments', bookings.map((b) => b.id), (ids, from, to) =>
          db.from('payments').select('id, booking_id, amount, created_at')
            .in('booking_id', ids).eq('payment_type', 'survey_fee').eq('status', 'pending')
            .order('id').range(from, to))
      : [],
    readIn<TaskState & { enquiry_id: string; task_key: string }>('job_task_state', enquiries.map((e) => e.id), (ids, from, to) =>
      db.from('job_task_state').select('enquiry_id, task_key, snoozed_until, dismissed_at')
        .in('enquiry_id', ids).order('enquiry_id').order('task_key').range(from, to)),
    readIn<{ survey_id: string; status: DocumentsState; error: string | null }>('survey_documents', reviewIds, (ids, from, to) =>
      db.from('survey_documents').select('survey_id, status, error').in('survey_id', ids).order('survey_id').range(from, to)),
    readIn<{ survey_id: string }>('survey_reports', reviewIds, (ids, from, to) =>
      db.from('survey_reports').select('survey_id').in('survey_id', ids).order('id').range(from, to)),
    readIn<{ id: string; email: string | null }>('customers', sentSurveys.flatMap((s) => s.customer_id ?? []), (ids, from, to) =>
      db.from('customers').select('id, email').in('id', ids).order('id').range(from, to)),
  ])

  const quotationsBySurvey = groupBy(quotations, (q) => q.survey_id)
  const sentQuotationIds = sentSurveys.flatMap((s) => latestQuotation(quotationsBySurvey.get(s.id) ?? [])?.id ?? [])
  const reminders = await readIn<ReminderRow & { quotation_id: string }>('quote_reminders', sentQuotationIds, (ids, from, to) =>
    db.from('quote_reminders').select('quotation_id, reminder_key, sent_at, created_at')
      .in('quotation_id', ids).order('id').range(from, to))

  const bookingsBySurvey = groupBy(bookings, (b) => b.survey_id)
  const paymentsByBooking = groupBy(payments, (p) => p.booking_id)
  const remindersByQuotation = groupBy(reminders, (r) => r.quotation_id)
  const stateByTask = new Map(states.map((s) => [`${s.enquiry_id}:${s.task_key}`, s]))
  const documentsBySurvey = new Map(documents.map((d) => [d.survey_id, d]))
  const reported = new Set(reports.map((r) => r.survey_id))
  const emails = new Map(customers.map((c) => [c.id, c.email]))

  const list: TodayList = {
    tasks: [],
    on_track: 0,
    snoozed: 0,
    counts: { to_book: 0, to_send: 0, awaiting_reply: 0, awaiting_reply_value: 0, surveys_today: 0 },
  }

  for (const e of enquiries) {
    const survey = chosen.get(e.id) ?? null
    const quotation = survey ? latestQuotation(quotationsBySurvey.get(survey.id) ?? []) : null
    const jobBookings = (surveysByEnquiry.get(e.id) ?? [])
      .flatMap((s) => bookingsBySurvey.get(s.id) ?? [])
      .sort((a, b) => `${a.booking_date} ${a.start_time}`.localeCompare(`${b.booking_date} ${b.start_time}`))
    const live = jobBookings.filter((b) => !DEAD_BOOKINGS.includes(b.status))
    const fee = jobBookings
      .flatMap((b) => paymentsByBooking.get(b.id) ?? [])
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0]
    const booking =
      view === 'surveyor' ? live[0] : (live.find((b) => b.id === fee?.booking_id) ?? live[0])
    const todays = live.filter((b) => b.booking_date === today)

    if (view === 'office') {
      if (e.status === 'new') list.counts.to_book++
      if (e.status === 'sent' && quotation && isUnansweredQuote(quotation)) {
        list.counts.awaiting_reply++
        list.counts.awaiting_reply_value += Number(quotation.total_incl_vat)
      }
    }
    list.counts.surveys_today += todays.length

    const job: TaskJob = {
      view,
      status: e.status,
      created_at: e.created_at,
      status_changed_at: e.status_changed_at,
      won_at: e.won_at,
      quotation,
      booking: booking ? { date: booking.booking_date, start_time: booking.start_time } : null,
      fee_created_at: fee?.created_at ?? null,
      own_booking_today: view === 'surveyor' && todays.length > 0,
    }
    const key = matchTask(job, now)
    if (!key) {
      list.on_track++
      continue
    }
    if (isHidden(stateByTask.get(`${e.id}:${key}`), e.status_changed_at, now)) {
      list.snoozed++
      continue
    }

    const row = survey ? documentsBySurvey.get(survey.id) : undefined
    const state: DocumentsState | null =
      key !== 'review_send'
        ? null
        : (row?.status ?? (quotation && survey && reported.has(survey.id) ? 'ready' : 'missing'))
    const { reason, tone, since } = describeTask(key, job, { documents: state, documents_error: row?.error ?? null }, now)

    let money: TodayTask['money'] = null
    if (key === 'fee') money = fee ? { amount: Number(fee.amount), label: 'Survey fee' } : null
    else if (key !== 'book' && key !== 'survey_today' && quotation) {
      money = { amount: Number(quotation.total_incl_vat), label: 'Quote, inc. VAT' }
    }

    const quoteReminders = quotation ? (remindersByQuotation.get(quotation.id) ?? []) : []
    const canRemind =
      quotation !== null &&
      reminderBlocker(
        {
          quotation,
          enquiry_status: e.status,
          email: survey?.customer_id ? (emails.get(survey.customer_id) ?? null) : null,
          reminders: quoteReminders,
        },
        now
      ) === null &&
      !remindedToday(quoteReminders, now)

    const older = taskAge({ key, since, quotation }, now) === 'older'
    // Counts only what Today leads with, so the summary agrees with the list
    if (key === 'review_send' && !older) list.counts.to_send++

    list.tasks.push({
      key,
      enquiry_id: e.id,
      survey_id: survey?.id ?? null,
      job_number: survey?.project_number ?? e.enquiry_number,
      customer: e.client_name || '',
      address: [e.site_address_1, e.site_postcode].filter(Boolean).join(', '),
      phone: e.client_phone || null,
      reason,
      tone,
      money,
      since,
      quotation_id: quotation?.id ?? null,
      payment_id: key === 'fee' ? (fee?.id ?? null) : null,
      booking: key === 'fee' || key === 'survey_today' ? job.booking : null,
      documents: state,
      can_remind: canRemind,
      older,
      already_sent: alreadySent(key, quotation),
    })
  }

  list.counts.awaiting_reply_value = Math.round(list.counts.awaiting_reply_value * 100) / 100
  list.tasks = sortTasks(list.tasks)
  return list
}
