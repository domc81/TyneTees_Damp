import { MobileError, mobileRoute } from '@/lib/mobile-auth'
import { saveBodySchema } from '@/lib/mobile-schemas'
import { loadSurvey, requireSurvey, saveCapture } from '@/lib/mobile-surveys'
import type { CaptureV2 } from '@/lib/survey-core'

export const dynamic = 'force-dynamic'

export const GET = mobileRoute<{ id: string }>(async (_request, { service, profile }, { id }) =>
  loadSurvey(service, await requireSurvey(service, profile, id))
)

export const PUT = mobileRoute<{ id: string }>(async (request, { service, profile }, { id }) => {
  const survey = await requireSurvey(service, profile, id)
  const body = await request.json().catch(() => {
    throw new MobileError(400, 'Invalid JSON body')
  })
  const parsed = saveBodySchema.safeParse(body)
  if (!parsed.success) {
    throw new MobileError(400, 'Invalid capture', {
      issues: parsed.error.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    })
  }
  return saveCapture(service, survey, parsed.data.capture as unknown as CaptureV2, {
    key: request.headers.get('idempotency-key'),
    ifMatch: request.headers.get('if-match')?.trim().replace(/^(W\/)?"|"$/g, ''),
  })
})
