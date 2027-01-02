// =============================================================================
// Report Generation API Route — LLM Narrative Generation via OpenRouter
// Generates professional survey narrative sections using Grok 4.1 Fast
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase-server'
import { generateNarrative } from '@/lib/report-narrative'
import type { NarrativeRequest } from '@/lib/report-generator'
import { isActiveStaff } from '@/lib/office-db'

interface GenerateReportRequest {
  surveyId: string
  sections: NarrativeRequest[]
}

/**
 * POST /api/generate-report
 * Batch generates narrative content for multiple report sections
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

    const body: GenerateReportRequest = await request.json()
    const { surveyId, sections } = body

    if (!surveyId || !sections || sections.length === 0) {
      return NextResponse.json(
        { error: 'Missing required fields: surveyId and sections' },
        { status: 400 }
      )
    }

    // Check for OpenRouter API key
    const apiKey = process.env.OPENROUTER_API_KEY
    if (!apiKey) {
      console.error('OPENROUTER_API_KEY not configured')
      return NextResponse.json(
        { error: 'LLM service not configured' },
        { status: 500 }
      )
    }

    return NextResponse.json({
      surveyId,
      sections: await generateNarrative(surveyId, sections),
    })
  } catch (error) {
    console.error('Error in /api/generate-report:', error)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
