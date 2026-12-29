import { MobileError, mobileRoute } from '@/lib/mobile-auth'
import { removePhoto, requireSurvey, updatePhoto } from '@/lib/mobile-surveys'

import { PHOTO_VISIBILITY_OPTIONS, type PhotoVisibility } from '@/types/survey-photo.types'

export const dynamic = 'force-dynamic'

const invalid = (name: string) => new MobileError(400, `Invalid field: ${name}`)

function changesFrom(body: unknown) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new MobileError(400, 'Invalid JSON body')
  const { description, visibility, category } = body as Record<string, unknown>
  const changes: { description?: string; visibility?: PhotoVisibility; category?: string } = {}
  if (description !== undefined) {
    if (typeof description !== 'string' || description.trim().length > 500) throw invalid('description')
    changes.description = description.trim()
  }
  if (visibility !== undefined) {
    if (!PHOTO_VISIBILITY_OPTIONS.some((o) => o.value === visibility)) throw invalid('visibility')
    changes.visibility = visibility as PhotoVisibility
  }
  if (category !== undefined) {
    const value = typeof category === 'string' ? category.trim() : ''
    if (!value || value.length > 80) throw invalid('category')
    changes.category = value
  }
  return changes
}

export const PATCH = mobileRoute<{ id: string; photoId: string }>(
  async (request, { service, profile }, { id, photoId }) => {
    const survey = await requireSurvey(service, profile, id)
    const body = await request.json().catch(() => {
      throw new MobileError(400, 'Invalid JSON body')
    })
    return updatePhoto(service, survey, photoId, changesFrom(body))
  }
)

export const DELETE = mobileRoute<{ id: string; photoId: string }>(
  async (_request, { service, profile }, { id, photoId }) =>
    removePhoto(service, await requireSurvey(service, profile, id), photoId)
)
