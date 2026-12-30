// One-step approval: the report is reviewed, finalised and published together.

import { NextRequest, NextResponse } from 'next/server'
import { fail, withReview } from '@/lib/job-review-route'
import { notifyReportPublished } from '@/lib/notifications-server'
import { generatePublishToken } from '@/lib/report-publish'

export const dynamic = 'force-dynamic'

export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  return withReview(params.id, 'jobs/approve-report', async ({ db, profile, review }) => {
    const blockers = review.issues.filter((i) => i.severity === 'block')
    if (blockers.length > 0) {
      return NextResponse.json(
        { error: blockers.map((i) => i.message).join(' '), issues: blockers },
        { status: 409 }
      )
    }
    if (!review.report) return fail(409, 'There is no report to send yet.')

    const read = async () => {
      const { data, error } = await db
        .from('survey_reports')
        .select('status, publish_token')
        .eq('id', review.report!.id)
        .single()
      if (error) throw new Error(error.message)
      return data
    }
    const report = await read()
    if (report.status === 'published' && report.publish_token) {
      return NextResponse.json({ status: 'published' })
    }

    const now = new Date().toISOString()
    let update = db
      .from('survey_reports')
      .update({
        status: 'published',
        publish_token: report.publish_token || generatePublishToken(),
        reviewed_by: profile.id,
        finalised_at: now,
        published_at: now,
        updated_at: now,
      })
      .eq('id', review.report.id)
      .in('status', ['generated', 'reviewed', 'finalised', 'published'])
    // An existing link must survive, even one set since the read
    update = report.publish_token
      ? update.eq('publish_token', report.publish_token)
      : update.is('publish_token', null)
    const { data: updated, error } = await update.select('id')
    if (error) throw new Error(error.message)
    if (!updated?.length) {
      if ((await read()).status === 'published') return NextResponse.json({ status: 'published' })
      return fail(409, 'The report changed while it was being approved. Try again.')
    }

    await notifyReportPublished(
      { id: review.report.id },
      { id: review.job.survey_id!, project_number: review.job.job_number, client_name: review.job.customer }
    ).catch((err) => console.error('[jobs/approve-report] notification failed:', err))

    return NextResponse.json({ status: 'published' })
  })
}
