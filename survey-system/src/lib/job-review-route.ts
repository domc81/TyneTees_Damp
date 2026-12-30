// Shared gate for the /api/jobs/[id] review routes: admin or office, and a job that exists.

import { NextResponse } from 'next/server'
import type { SupabaseClient } from '@supabase/supabase-js'
import { z } from 'zod'
import { loadReview, type Costing, type ReviewData } from './job-review'
import { getCaller, officeDb, type Caller } from './office-db'
import { refreshDraftQuotation } from './quotation-create'
import { computeCosting, CostingError } from './server-costing'

export const fail = (status: number, error: string) => NextResponse.json({ error }, { status })

export async function withReview(
  enquiryId: string,
  label: string,
  run: (ctx: { db: SupabaseClient; profile: Caller; review: ReviewData }) => Promise<NextResponse>
): Promise<NextResponse> {
  try {
    const db = officeDb()
    const caller = await getCaller(db, ['admin', 'office'])
    if ('error' in caller) return fail(caller.status, caller.error)
    if (!z.string().uuid().safeParse(enquiryId).success) return fail(404, 'Job not found')
    const review = await loadReview(db, enquiryId)
    if (!review) return fail(404, 'Job not found')
    return await run({ db, profile: caller.profile, review })
  } catch (err) {
    console.error(`[${label}]`, err instanceof Error ? err.message : err)
    return fail(500, 'Something went wrong. Try again.')
  }
}

/** Why the draft cannot be changed, or null if it can. */
export function lockedReason(review: ReviewData): string | null {
  if (review.sent) return 'These documents have already been sent, so the quote cannot be changed.'
  if (!review.job.survey_id || !review.quotation) return 'There is no quote to change yet.'
  if (review.quotation.status !== 'draft') return 'This quote is no longer a draft, so it cannot be changed.'
  return null
}

/** Reprice the survey into the existing draft and return the screen's new data. */
export async function repriceDraft(db: SupabaseClient, review: ReviewData): Promise<NextResponse> {
  let costing: Costing
  try {
    costing = await computeCosting(review.job.survey_id!)
  } catch (err) {
    if (err instanceof CostingError) return fail(422, err.message)
    throw err
  }
  if (!(await refreshDraftQuotation(db, review.quotation!.id, costing.totals.payload))) {
    return fail(409, 'This quote is no longer a draft, so it cannot be changed.')
  }
  return NextResponse.json(await loadReview(db, review.job.enquiry_id, costing))
}
