import { NextRequest } from 'next/server'
import { z } from 'zod'
import { fail, lockedReason, repriceDraft, withReview } from '@/lib/job-review-route'
import { saveSectionAdjustment, saveSectionInclusion } from '@/lib/pricing-data'

export const dynamic = 'force-dynamic'

const Body = z
  .object({
    section_key: z.string().min(1),
    survey_type: z.string().min(1),
    adjustment_pct: z.number().min(-5).max(50).optional(),
    is_included: z.boolean().optional(),
  })
  .refine((b) => b.adjustment_pct !== undefined || b.is_included !== undefined)

export async function PATCH(request: NextRequest, { params }: { params: { id: string } }) {
  return withReview(params.id, 'jobs/price', async ({ db, review }) => {
    const parsed = Body.safeParse(await request.json().catch(() => null))
    if (!parsed.success) return fail(400, 'The adjustment must be between -5 and 50 percent.')
    const locked = lockedReason(review)
    if (locked) return fail(409, locked)

    const { section_key, survey_type, is_included } = parsed.data
    // The column holds two decimal places
    const pct =
      parsed.data.adjustment_pct === undefined ? undefined : Math.round(parsed.data.adjustment_pct * 100) / 100
    const section = review.price?.sections.find(
      (s) => s.section_key === section_key && s.survey_type === survey_type
    )
    if (!section) return fail(400, 'That part of the price is no longer there. Reload and try again.')
    if (is_included !== undefined && !section.is_optional) {
      return fail(400, 'Only optional work can be left out.')
    }

    const surveyId = review.job.survey_id!
    if (pct !== undefined) await saveSectionAdjustment(surveyId, section_key, survey_type, pct, db)
    if (is_included !== undefined) await saveSectionInclusion(surveyId, section_key, survey_type, is_included, db)

    // The savers swallow errors, so read the row back
    const { data: saved, error } = await db
      .from('costing_section_adjustments')
      .select('adjustment_pct, is_included, costing_sections!inner ( section_key, survey_type )')
      .eq('survey_id', surveyId)
      .eq('costing_sections.section_key', section_key)
      .eq('costing_sections.survey_type', survey_type)
      .maybeSingle()
    if (error) throw new Error(error.message)
    if (
      !saved ||
      (pct !== undefined && Number(saved.adjustment_pct) !== pct) ||
      (is_included !== undefined && saved.is_included !== is_included)
    ) {
      return fail(500, 'The change was not saved. Try again.')
    }

    return repriceDraft(db, review)
  })
}
