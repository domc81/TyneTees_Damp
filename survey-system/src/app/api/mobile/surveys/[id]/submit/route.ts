import { mobileRoute } from '@/lib/mobile-auth'
import { requireSurvey, submitSurvey } from '@/lib/mobile-surveys'

export const dynamic = 'force-dynamic'

export const POST = mobileRoute<{ id: string }>(async (_request, { service, profile }, { id }) =>
  submitSurvey(service, await requireSurvey(service, profile, id), profile)
)
