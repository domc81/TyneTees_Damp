import { NextRequest } from 'next/server'
import { fail, lockedReason, repriceDraft, withReview } from '@/lib/job-review-route'

export const dynamic = 'force-dynamic'

export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  return withReview(params.id, 'jobs/update-quote', async ({ db, review }) => {
    const locked = lockedReason(review)
    return locked ? fail(409, locked) : repriceDraft(db, review)
  })
}
