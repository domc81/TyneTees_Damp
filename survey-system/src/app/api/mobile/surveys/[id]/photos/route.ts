import { MobileError, mobileRoute } from '@/lib/mobile-auth'
import { appendPhoto, requireSurvey, storeOriginal, UUID_RE, type NewPhoto } from '@/lib/mobile-surveys'
import { PHOTO_VISIBILITY_OPTIONS, type PhotoStep, type PhotoVisibility } from '@/types/survey-photo.types'

export const dynamic = 'force-dynamic'

const MAX_BYTES = 10 * 1024 * 1024
const STEPS: PhotoStep[] = ['site_details', 'external_inspection', 'room_inspection']

/** Pixel size from the JPEG start-of-frame marker; zeros if it cannot be found. */
function jpegSize(b: Buffer): { width: number; height: number } {
  let i = 2
  while (i + 9 < b.length && b[i] === 0xff) {
    const marker = b[i + 1]
    if (marker === 0xff) {
      i += 1
      continue
    }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) }
    }
    i += 2 + b.readUInt16BE(i + 2)
  }
  return { width: 0, height: 0 }
}

export const POST = mobileRoute<{ id: string }>(async (request, { service, profile }, { id }) => {
  const survey = await requireSurvey(service, profile, id)
  const tooLarge = new MobileError(413, 'Photo is larger than 10 MB')
  if (Number(request.headers.get('content-length')) > MAX_BYTES + 64 * 1024) throw tooLarge

  const form = await request.formData().catch(() => {
    throw new MobileError(400, 'Invalid multipart body')
  })
  const text = (name: string) => {
    const v = form.get(name)
    return typeof v === 'string' && v !== '' ? v : undefined
  }
  const invalid = (name: string) => new MobileError(400, `Invalid or missing field: ${name}`)
  const number = (name: string) => {
    const v = text(name)
    if (v === undefined) return undefined
    if (!Number.isFinite(Number(v))) throw invalid(name)
    return Number(v)
  }

  const photoId = text('id')
  if (!photoId || !/^[A-Za-z0-9_-]{8,80}$/.test(photoId)) throw invalid('id')
  const step = text('step') as PhotoStep
  if (!STEPS.includes(step)) throw invalid('step')
  const variant = text('variant') ?? 'main'
  if (variant !== 'main' && variant !== 'original') throw invalid('variant')

  const readJpeg = async () => {
    const upload = form.get('file')
    if (!upload || typeof upload === 'string' || upload.size === 0) throw new MobileError(400, 'No file provided')
    if (upload.size > MAX_BYTES) throw tooLarge
    const file = Buffer.from(await upload.arrayBuffer())
    if (file[0] !== 0xff || file[1] !== 0xd8 || file[2] !== 0xff) {
      throw new MobileError(415, 'Only JPEG photos are accepted')
    }
    return file
  }
  if (variant === 'original') {
    return storeOriginal(service, survey, { id: photoId, step }, await readJpeg())
  }

  const category = text('category')?.trim()
  if (!category) throw invalid('category')
  const roomId = text('room_id')
  if (roomId && !UUID_RE.test(roomId)) throw invalid('room_id')
  const visibility = (text('visibility') ?? 'customer') as PhotoVisibility
  if (!PHOTO_VISIBILITY_OPTIONS.some((o) => o.value === visibility)) throw invalid('visibility')
  const takenAt = text('taken_at') ?? new Date().toISOString()
  if (Number.isNaN(Date.parse(takenAt))) throw invalid('taken_at')

  const file = await readJpeg()

  const size = jpegSize(file)
  const latitude = number('latitude')
  const longitude = number('longitude')
  const photo: NewPhoto = {
    id: photoId,
    step,
    category,
    description: text('description') ?? '',
    ...(roomId ? { room_id: roomId.toLowerCase() } : {}),
    width: number('width') || size.width,
    height: number('height') || size.height,
    taken_at: takenAt,
    ...(latitude === undefined ? {} : { latitude }),
    ...(longitude === undefined ? {} : { longitude }),
    visibility,
  }
  return appendPhoto(service, survey, photo, file)
})
