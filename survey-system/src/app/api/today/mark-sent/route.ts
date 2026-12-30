// Moves jobs whose quote already went out from "Surveyed" to "Sent". Emails nothing.

import { NextRequest, NextResponse } from 'next/server'
import { z } from 'zod'
import { getCaller, groupBy, officeDb, readIn } from '@/lib/office-db'
import { canMarkSent, latestQuotation, pickSurvey, type TaskQuotation } from '@/lib/today-rules'

export const dynamic = 'force-dynamic'

const Body = z.object({ enquiry_ids: z.array(z.string().uuid()).min(1).max(100) })

export async function POST(request: NextRequest) {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office'])
    if ('error' in caller) return NextResponse.json({ error: caller.error }, { status: caller.status })

    const parsed = Body.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
    const ids = Array.from(new Set(parsed.data.enquiry_ids))

    const enquiries = await readIn<{ id: string; status: string }>('enquiries', ids, (chunk, from, to) =>
      db.from('enquiries').select('id, status').in('id', chunk).order('id').range(from, to))
    const surveys = await readIn<{ id: string; enquiry_id: string; survey_completed: boolean | null; created_at: string }>(
      'surveys', ids, (chunk, from, to) =>
        db.from('surveys').select('id, enquiry_id, survey_completed, created_at')
          .in('enquiry_id', chunk).order('id').range(from, to))
    const quotations = await readIn<TaskQuotation & { survey_id: string; version: number }>(
      'quotations', surveys.map((s) => s.id), (chunk, from, to) =>
        db.from('quotations')
          .select('survey_id, version, status, sent_at, first_viewed_at, valid_until, accepted_at, declined_at, responded_at')
          .in('survey_id', chunk).order('id').range(from, to))

    const jobs = new Map(enquiries.map((e) => [e.id, e]))
    const surveysByEnquiry = groupBy(surveys, (s) => s.enquiry_id)
    const quotationsBySurvey = groupBy(quotations, (q) => q.survey_id)
    const updated: string[] = []
    const skipped: { id: string; reason: string }[] = []

    for (const id of ids) {
      const survey = pickSurvey(surveysByEnquiry.get(id) ?? [])
      const quotation = survey ? latestQuotation(quotationsBySurvey.get(survey.id) ?? []) : null
      const check = canMarkSent(jobs.get(id) ?? null, quotation)
      if (!check.ok) {
        skipped.push({ id, reason: check.reason })
        continue
      }

      // Guarded on the old status, so a second press or a colleague's change does nothing
      const { data, error } = await db.from('enquiries').update({ status: 'sent' })
        .eq('id', id).eq('status', 'survey_complete').select('id')
      if (error || !data?.length) {
        if (error) console.error('[today/mark-sent] Update failed:', error.message)
        skipped.push({ id, reason: error ? 'That did not save. Try again.' : 'It has already moved on.' })
        continue
      }
      updated.push(id)

      const { error: logError } = await db.from('enquiry_activity').insert({
        enquiry_id: id,
        user_id: caller.profile.id,
        activity_type: 'status_change',
        title: 'Status changed from survey_complete to sent',
        description: 'Quote was already sent; stage corrected from Today',
        metadata: { old_status: 'survey_complete', new_status: 'sent', source: 'today_bulk' },
      })
      // The job has moved, so report it as moved even if the history line is lost
      if (logError) console.error('[today/mark-sent] Activity not recorded:', id, logError.message)
    }

    return NextResponse.json({ updated, skipped })
  } catch (err) {
    console.error('[today/mark-sent] Failed:', err)
    return NextResponse.json({ error: 'The jobs could not be marked as sent' }, { status: 500 })
  }
}
