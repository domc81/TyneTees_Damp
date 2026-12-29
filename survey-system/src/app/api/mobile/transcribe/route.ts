import { mobileRoute } from '@/lib/mobile-auth'
import { transcribeRequest, WEB_AUDIO_TYPES } from '@/lib/transcription'

export const dynamic = 'force-dynamic'

export const POST = mobileRoute(async (request) =>
  transcribeRequest(request, {
    source: 'api/mobile/transcribe',
    allowedTypes: [...WEB_AUDIO_TYPES, 'audio/mp4', 'audio/m4a', 'audio/x-m4a', 'audio/aac', 'audio/mpeg'],
    ignoreTypeParams: true,
    invalidTypeMessage: 'Invalid audio format. Supported: WebM, WAV, MP3, OGG, MP4, M4A, AAC',
  })
)
