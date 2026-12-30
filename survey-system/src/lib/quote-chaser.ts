// Server-side only: finds and sends quotation reminders.

import type { SupabaseClient } from '@supabase/supabase-js'
import { londonDate } from './london-date'
import { sendEmail } from './email-service'
import { quoteReminderEmail } from './email-templates'
import { groupBy, readAll, readIn } from './office-db'
import {
  findCandidates, parseChaserDays, remindedToday, reminderBlocker,
  type ReminderRow, type ReminderSubject,
} from './quote-reminder-rules'
import { latestQuotation, pickSurvey } from './today-rules'

const QUOTATION_COLUMNS =
  'id, survey_id, version, status, sent_at, first_viewed_at, valid_until, accepted_at, declined_at, responded_at, share_token'

type QuotationRow = ReminderSubject['quotation'] & { survey_id: string; version: number; share_token: string | null }
interface SurveyRow {
  id: string
  enquiry_id: string | null
  customer_id: string | null
  survey_completed: boolean | null
  created_at: string
}
interface CustomerRow {
  id: string
  first_name: string | null
  last_name: string | null
  email: string | null
}

export interface LoadedReminder extends ReminderSubject {
  quotation: QuotationRow
  enquiry_id: string
  survey_id: string
  customer_id: string | null
  customer_name: string
}

/** A setting that is missing, unreadable or not JSON comes back undefined. */
async function readSetting(db: SupabaseClient, key: string): Promise<unknown> {
  const { data, error } = await db.from('platform_settings').select('value').eq('key', key).maybeSingle()
  if (error || !data) return undefined
  try {
    return JSON.parse(data.value)
  } catch {
    return undefined
  }
}

export async function chaserSettings(db: SupabaseClient): Promise<{ enabled: boolean; steps: number[] | null }> {
  const [enabled, days] = await Promise.all([
    readSetting(db, 'quote_chaser_enabled'),
    readSetting(db, 'quote_chaser_days'),
  ])
  const steps = parseChaserDays(days)
  return { enabled: enabled === true && steps !== null, steps }
}

/** The job's current quotation with everything the rules need, per enquiry. */
export async function loadReminderSubjects(
  db: SupabaseClient,
  enquiries: { id: string; status: string }[]
): Promise<LoadedReminder[]> {
  const surveys = await readIn<SurveyRow>('surveys', enquiries.map((e) => e.id), (ids, from, to) =>
    db.from('surveys').select('id, enquiry_id, customer_id, survey_completed, created_at')
      .in('enquiry_id', ids).order('id').range(from, to))
  const byEnquiry = groupBy(surveys, (s) => s.enquiry_id ?? '')
  const jobs = enquiries.flatMap((e) => {
    const survey = pickSurvey(byEnquiry.get(e.id) ?? [])
    return survey ? [{ enquiry: e, survey }] : []
  })

  const quotations = await readIn<QuotationRow>('quotations', jobs.map((j) => j.survey.id), (ids, from, to) =>
    db.from('quotations').select(QUOTATION_COLUMNS).in('survey_id', ids).order('id').range(from, to))
  const bySurvey = groupBy(quotations, (q) => q.survey_id)

  const [reminders, customers] = await Promise.all([
    readIn<ReminderRow & { quotation_id: string }>('quote_reminders', quotations.map((q) => q.id), (ids, from, to) =>
      db.from('quote_reminders').select('quotation_id, reminder_key, sent_at, created_at')
        .in('quotation_id', ids).order('id').range(from, to)),
    readIn<CustomerRow>('customers', jobs.flatMap((j) => j.survey.customer_id ?? []), (ids, from, to) =>
      db.from('customers').select('id, first_name, last_name, email').in('id', ids).order('id').range(from, to)),
  ])
  const byQuotation = groupBy(reminders, (r) => r.quotation_id)
  const customerById = new Map(customers.map((c) => [c.id, c]))

  return jobs.flatMap(({ enquiry, survey }) => {
    const quotation = latestQuotation(bySurvey.get(survey.id) ?? [])
    if (!quotation) return []
    const customer = survey.customer_id ? customerById.get(survey.customer_id) : undefined
    return [{
      quotation,
      enquiry_status: enquiry.status,
      email: customer?.email?.trim() || null,
      reminders: byQuotation.get(quotation.id) ?? [],
      enquiry_id: enquiry.id,
      survey_id: survey.id,
      customer_id: customer?.id ?? null,
      customer_name: [customer?.first_name, customer?.last_name].filter(Boolean).join(' '),
    }]
  })
}

export async function findReminderCandidates(db: SupabaseClient, now: Date) {
  const { steps } = await chaserSettings(db)
  if (!steps) return []
  const enquiries = await readAll<{ id: string; status: string }>('enquiries', (from, to) =>
    db.from('enquiries').select('id, status').eq('status', 'sent').order('id').range(from, to))
  return findCandidates(await loadReminderSubjects(db, enquiries), steps, now)
}

export type ReminderResult =
  | { outcome: 'sent'; sentTo: string }
  | { outcome: 'skipped'; reason: string }
  | { outcome: 'failed'; reason: string }

const ALREADY_TODAY = 'A reminder has already gone to this customer today.'

async function loadForQuotation(db: SupabaseClient, quotationId: string): Promise<LoadedReminder | null> {
  const { data, error } = await db
    .from('quotations')
    .select('surveys ( enquiry_id, enquiries ( id, status ) )')
    .eq('id', quotationId)
    .maybeSingle()
  if (error) throw new Error(`quotations: ${error.message}`)
  const enquiry = (data?.surveys as unknown as { enquiries: { id: string; status: string } | null } | null)?.enquiries
  if (!enquiry) return null
  const [subject] = await loadReminderSubjects(db, [enquiry])
  // A newer version or survey has replaced this quotation.
  return subject?.quotation.id === quotationId ? subject : null
}

/** Claim, re-check, send. The unique (quotation, key) row stops two senders doubling up. */
export async function sendReminder(
  db: SupabaseClient,
  quotationId: string,
  reminderKey: string,
  sentBy: string | null,
  now: Date = new Date()
): Promise<ReminderResult> {
  const { data: claim, error: claimError } = await db
    .from('quote_reminders')
    .insert({ quotation_id: quotationId, reminder_key: reminderKey, created_by: sentBy })
    .select('id')
    .single()
  if (claimError?.code === '23505') return { outcome: 'skipped', reason: ALREADY_TODAY }
  if (claimError || !claim) throw new Error(`quote_reminders: ${claimError?.message ?? 'no row'}`)

  const release = async () => {
    const { error } = await db.from('quote_reminders').delete().eq('id', claim.id)
    if (error) console.error('[quote-chaser] Claim not released:', error.message)
  }

  let subject: LoadedReminder
  let sentTo: string
  try {
    const loaded = await loadForQuotation(db, quotationId)
    const blocker = loaded ? reminderBlocker(loaded, now) : 'This quote is no longer the current one.'
    const others = loaded?.reminders.filter((r) => r.reminder_key !== reminderKey) ?? []
    if (!loaded || blocker || remindedToday(others, now)) {
      await release()
      return { outcome: 'skipped', reason: blocker ?? ALREADY_TODAY }
    }
    subject = loaded
    sentTo = loaded.email!

    const appUrl = (process.env.NEXT_PUBLIC_APP_URL ?? '').replace(/\/$/, '')
    if (!appUrl || !subject.quotation.share_token) throw new Error('No link can be built for this quotation')
    const email = await quoteReminderEmail({
      customerName: subject.customer_name,
      quotationUrl: `${appUrl}/q/${subject.quotation.share_token}`,
      validUntil: subject.quotation.valid_until!,
      second: subject.reminders.some((r) => r.sent_at !== null),
    })
    const result = await sendEmail({
      to: sentTo,
      subject: email.subject,
      html: email.html,
      templateName: 'quote_reminder',
      surveyId: subject.survey_id,
      quotationId,
      customerId: subject.customer_id ?? undefined,
      recipientName: subject.customer_name || undefined,
      sentBy: sentBy ?? undefined,
    })
    if (!result.success) {
      await release()
      return { outcome: 'failed', reason: result.error ?? 'Failed to send email' }
    }
  } catch (err) {
    await release()
    throw err
  }

  // The email has gone: from here on the claim stays, whatever fails.
  const { error: stampError } = await db
    .from('quote_reminders')
    .update({ sent_at: new Date().toISOString() })
    .eq('id', claim.id)
  if (stampError) console.error('[quote-chaser] sent_at not recorded:', stampError.message)

  const { error: activityError } = await db.from('enquiry_activity').insert({
    enquiry_id: subject.enquiry_id,
    user_id: sentBy,
    activity_type: 'email_sent',
    title: 'Quote reminder sent',
    metadata: { quotation_id: quotationId, reminder_key: reminderKey, date: londonDate(now) },
  })
  if (activityError) console.error('[quote-chaser] Activity not logged:', activityError.message)

  return { outcome: 'sent', sentTo }
}
