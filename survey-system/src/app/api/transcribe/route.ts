// =============================================================================
// Speech-to-Text API Route — Deepgram Transcription
// Accepts audio recordings and returns transcribed text
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase-server'
import { transcribeRequest, WEB_AUDIO_TYPES } from '@/lib/transcription'
import { isActiveStaff } from '@/lib/office-db'

/**
 * POST /api/transcribe
 * Transcribes audio file using Deepgram API
 */
export async function POST(request: NextRequest) {
  try {
    // Require authenticated session
    const supabase = createServerClient()
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json({ error: 'Unauthorised' }, { status: 401 })
    }
    if (!(await isActiveStaff(user.id))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    return await transcribeRequest(request, {
      source: 'api/transcribe',
      allowedTypes: WEB_AUDIO_TYPES,
      invalidTypeMessage: 'Invalid audio format. Supported: WebM, WAV, MP3, OGG',
    })
  } catch (error) {
    console.error('Error in /api/transcribe:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
