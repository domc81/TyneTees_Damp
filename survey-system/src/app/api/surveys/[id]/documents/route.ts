// POST /api/surveys/[id]/documents: draft the quotation and report for a survey.

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase-server'
import { recordingClient } from '@/lib/server-costing'
import { autoDocumentsEnabled, ensureDocuments, rebuildReport, startDocuments } from '@/lib/auto-documents'

export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const { data: { user }, error } = await createServerClient().auth.getUser()
    if (error || !user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const { data: profile } = await recordingClient()
      .db.from('user_profiles')
      .select('role, is_active')
      .eq('user_id', user.id)
      .maybeSingle()
    if (!profile?.is_active || !['admin', 'office', 'surveyor'].includes(profile.role)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const body = await request.json().catch(() => ({}))
    if (body?.manual === true || body?.rebuildReport === true) {
      if (!['admin', 'office'].includes(profile.role)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
      }
      const run = body.rebuildReport === true ? rebuildReport : ensureDocuments
      return NextResponse.json(await run(params.id))
    }

    const enabled = await autoDocumentsEnabled()
    if (enabled) startDocuments(params.id)
    return NextResponse.json({ status: enabled ? 'running' : 'off' }, { status: 202 })
  } catch (err) {
    console.error('[documents] request failed:', err instanceof Error ? err.message : err)
    return NextResponse.json({ error: 'Something went wrong. Try again.' }, { status: 500 })
  }
}
