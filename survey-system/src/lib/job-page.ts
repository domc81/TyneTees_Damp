// Everything the job page shows. Server only, read only.

import type { SupabaseClient } from '@supabase/supabase-js'
import type { JobPageData, JobPayment, JobQuotation } from './job-page-rules'
import { readIn } from './office-db'
import { loadReminderSubjects } from './quote-chaser'
import { remindedToday, reminderBlocker } from './quote-reminder-rules'
import { latestQuotation, pickSurvey } from './today-rules'

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

const toQuotation = (q: any): JobQuotation => ({
  id: q.id,
  number: q.quotation_number,
  version: q.version,
  status: q.status,
  total: Number(q.total_incl_vat),
  deposit: Number(q.deposit_amount),
  valid_until: q.valid_until,
  sent_at: q.sent_at,
  first_viewed_at: q.first_viewed_at,
  accepted_at: q.accepted_at,
  declined_at: q.declined_at,
  responded_at: q.responded_at ?? null,
})

const toSurvey = (s: any) => ({ id: s.id, number: s.project_number, completed: s.survey_completed === true })

/** Null when there is no such job. */
export async function loadJobPage(db: SupabaseClient, enquiryId: string, now: Date): Promise<JobPageData | null> {
  const e = ok(await db.from('enquiries').select('*').eq('id', enquiryId).maybeSingle()) as any
  if (!e) return null

  const [surveys, history, holdTemplate] = await Promise.all([
    db
      .from('surveys')
      .select('id, project_number, survey_completed, created_at')
      .eq('enquiry_id', enquiryId)
      .then(ok),
    db
      .from('enquiry_activity')
      .select('id, title, created_at, user:user_profiles!user_id(display_name)')
      .eq('enquiry_id', enquiryId)
      .order('created_at', { ascending: false })
      .limit(15)
      .then(ok),
    e.hold_reason
      ? db.from('on_hold_message_templates').select('display_label').eq('reason_key', e.hold_reason).limit(1).then(ok)
      : null,
  ])

  const surveyRows = (surveys ?? []) as any[]
  const survey = pickSurvey(surveyRows)
  const surveyIds = surveyRows.map((s) => s.id)

  const [bookings, quotations, reports] = await Promise.all([
    readIn<any>('survey_bookings', surveyIds, (ids, from, to) =>
      db
        .from('survey_bookings')
        .select('id, survey_id, booking_date, start_time, status, surveyor:user_profiles!surveyor_id(display_name)')
        .in('survey_id', ids)
        .order('booking_date', { ascending: false })
        .order('id')
        .range(from, to)
    ),
    readIn<any>('quotations', surveyIds, (ids, from, to) =>
      db.from('quotations').select('*').in('survey_id', ids).order('id').range(from, to)
    ),
    survey
      ? db
          .from('survey_reports')
          .select('id, status, sent_at, first_viewed_at, view_count')
          .eq('survey_id', survey.id)
          .order('created_at', { ascending: false })
          .limit(1)
          .then(ok)
      : null,
  ])

  const paymentsBy = (column: 'booking_id' | 'quotation_id', ids: string[]) =>
    readIn<any>('payments', ids, (chunk, from, to) =>
      db.from('payments').select('*').in(column, chunk).order('id').range(from, to)
    )
  const found = (
    await Promise.all([
      paymentsBy('booking_id', bookings.map((b) => b.id)),
      paymentsBy('quotation_id', quotations.map((q) => q.id)),
    ])
  ).flat()
  const payments: JobPayment[] = Array.from(new Map(found.map((p) => [p.id, p])).values())
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((p) => ({
      id: p.id,
      type: p.payment_type,
      amount: Number(p.amount),
      status: p.status,
      method: p.payment_method,
      paid_at: p.paid_at,
      created_at: p.created_at,
    }))

  const live = bookings.filter((b) => b.status !== 'cancelled')
  const booking = live.find((b) => b.survey_id === survey?.id) ?? live[0] ?? null

  const own = quotations.filter((q) => q.survey_id === survey?.id)
  const latest = latestQuotation(own)

  // The same subject and rule the remind route uses, so the button never offers what it would refuse
  let reminder = { allowed: false, reminded_today: false }
  if (e.status === 'sent') {
    const [subject] = await loadReminderSubjects(db, [e])
    if (subject) {
      const today = remindedToday(subject.reminders, now)
      reminder = { allowed: !today && !reminderBlocker(subject, now), reminded_today: today }
    }
  }

  return {
    job: {
      enquiry_id: e.id,
      job_number: survey?.project_number ?? e.enquiry_number,
      status: e.status,
      customer: e.client_name || '',
      address: [e.site_address_1, e.site_address_2, e.site_city, e.site_postcode].filter(Boolean).join(', '),
      phone: e.client_phone || null,
      email: e.client_email || null,
      problem: e.reported_problem || null,
      notes: e.notes || null,
      source: e.source || null,
      created_at: e.created_at,
      status_changed_at: e.status_changed_at,
      won_at: e.won_at,
      hold_reason: (holdTemplate as any)?.[0]?.display_label ?? null,
      hold_note: e.hold_reason_note || null,
      loss_reason: e.loss_reason || null,
    },
    survey: survey && toSurvey(survey),
    other_surveys: surveyRows.filter((s) => s.id !== survey?.id).map(toSurvey),
    booking: booking && {
      date: booking.booking_date,
      start_time: booking.start_time,
      status: booking.status,
      surveyor: booking.surveyor?.display_name ?? null,
    },
    quotation: latest && toQuotation(latest),
    earlier_quotations: own
      .filter((q) => q.id !== latest?.id)
      .sort((a, b) => b.version - a.version)
      .map(toQuotation),
    report: (reports as any)?.[0] ?? null,
    payments,
    history: ((history ?? []) as any[]).map((h) => ({
      id: h.id,
      title: h.title,
      created_at: h.created_at,
      who: h.user?.display_name ?? null,
    })),
    reminder,
  }
}
