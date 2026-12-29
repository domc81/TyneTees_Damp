import { mobileRoute } from '@/lib/mobile-auth'
import { removePhoto, requireSurvey } from '@/lib/mobile-surveys'

export const dynamic = 'force-dynamic'

export const DELETE = mobileRoute<{ id: string; photoId: string }>(
  async (_request, { service, profile }, { id, photoId }) =>
    removePhoto(service, await requireSurvey(service, profile, id), photoId)
)
