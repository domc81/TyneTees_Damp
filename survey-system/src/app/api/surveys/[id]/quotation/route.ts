// =============================================================================
// Quotation Generation API — Creates frozen quotation snapshots from costing data
// POST /api/surveys/[id]/quotation
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js'
import { createClient as createServerClient } from '@/lib/supabase-server'
import { createQuotation, QuotationError } from '@/lib/quotation-create'
import type { QuotationPayload } from '@/lib/costing-summary'

// Service-role client for inserts (bypasses RLS)
function getServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    throw new Error('Missing SUPABASE_SERVICE_ROLE_KEY or SUPABASE_URL environment variables')
  }

  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  })
}

// Verify the requesting user is authenticated and has admin/office role
async function verifyAuthorized(): Promise<{ authorized: boolean; userId?: string; forbidden?: boolean }> {
  try {
    const supabase = createServerClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return { authorized: false }

    // Quotation generation requires admin or office role
    const serviceClient = getServiceClient()
    const { data: profile } = await serviceClient
      .from('user_profiles')
      .select('role')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single()

    if (!profile || !['admin', 'office'].includes(profile.role)) {
      return { authorized: false, userId: user.id, forbidden: true }
    }

    return { authorized: true, userId: user.id }
  } catch {
    return { authorized: false }
  }
}

/**
 * POST /api/surveys/[id]/quotation
 * Creates a new quotation (or new version) with frozen snapshot data.
 */
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    // Auth + role check (admin/office only)
    const { authorized, forbidden } = await verifyAuthorized()
    if (!authorized) {
      return NextResponse.json(
        { error: forbidden ? 'Forbidden — admin or office role required' : 'Unauthorized' },
        { status: forbidden ? 403 : 401 }
      )
    }

    const surveyId = params.id
    if (!surveyId) {
      return NextResponse.json({ error: 'Missing survey ID' }, { status: 400 })
    }

    const body: QuotationPayload = await request.json()
    const { subtotalCombined, psoTotal, vatAmount, totalInclVat, sections } = body

    if (sections == null || !Array.isArray(sections)) {
      return NextResponse.json(
        { error: 'Missing required field: sections' },
        { status: 400 }
      )
    }

    // Validate totals are sensible — prevent zero or negative quotations
    if (totalInclVat <= 0) {
      return NextResponse.json(
        { error: 'Quotation total must be greater than zero' },
        { status: 400 }
      )
    }

    // Verify subtotal + VAT equals total (within rounding tolerance)
    const expectedTotal = subtotalCombined + psoTotal + vatAmount
    if (Math.abs(expectedTotal - totalInclVat) > 0.02) {
      return NextResponse.json(
        { error: `Total mismatch: subtotal + PSO + VAT = ${expectedTotal.toFixed(2)}, but totalInclVat = ${totalInclVat.toFixed(2)}` },
        { status: 400 }
      )
    }

    return NextResponse.json(await createQuotation(getServiceClient(), surveyId, body))
  } catch (err) {
    if (err instanceof QuotationError) {
      return NextResponse.json({ error: err.message }, { status: err.status })
    }
    console.error('Quotation generation error:', err)
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    )
  }
}
