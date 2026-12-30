import { NextRequest, NextResponse } from 'next/server'
import { withReview } from '@/lib/job-review-route'

export const dynamic = 'force-dynamic'

export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  return withReview(params.id, 'jobs/review', async ({ review }) => NextResponse.json(review))
}
