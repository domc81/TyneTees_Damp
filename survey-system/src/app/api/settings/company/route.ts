// =============================================================================
// Company Profile API — GET & PATCH /api/settings/company
// GET: any active member of staff. PATCH: admin only.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createClient as createServerClient } from '@/lib/supabase-server'
import { getCompanyProfilePublic, updateCompanyProfile } from '@/lib/company-profile'
import { isActiveStaff } from '@/lib/office-db'
import type { CompanyProfileUpdate } from '@/types/database.types'

export const dynamic = 'force-dynamic'

// Fields that the PATCH endpoint accepts (prevents updating id, timestamps, etc.)
const UPDATABLE_FIELDS = new Set([
  'name',
  'trading_name',
  'established_year',
  'registered_address_line1',
  'registered_address_line2',
  'registered_address_city',
  'registered_address_county',
  'registered_address_postcode',
  'phone_primary',
  'phone_secondary',
  'email_primary',
  'email_secondary',
  'website',
  'logo_url',
  'about_us_text',
  'terms_and_conditions',
  'default_deposit_note',
  'guarantee_years',
  'guarantee_scheme_name',
  'company_registration_number',
  'vat_number',
])

/**
 * Verify the caller has an active Supabase session.
 * Returns the user ID on success, or null if unauthenticated.
 */
async function verifyAuthenticated(): Promise<string | null> {
  try {
    const supabase = createServerClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return null
    return user.id
  } catch {
    return null
  }
}

async function verifyAdmin(): Promise<{ authorized: boolean; userId?: string }> {
  try {
    const supabase = createServerClient()
    const { data: { user }, error } = await supabase.auth.getUser()
    if (error || !user) return { authorized: false }

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .single()

    if (!profile || profile.role !== 'admin') return { authorized: false }
    return { authorized: true, userId: user.id }
  } catch {
    return { authorized: false }
  }
}

// =============================================================================
// GET /api/settings/company
// =============================================================================

export async function GET(_request: NextRequest) {
  const userId = await verifyAuthenticated()
  if (!userId) {
    return NextResponse.json(
      { error: 'Authentication required' },
      { status: 401 }
    )
  }

  try {
    if (!(await isActiveStaff(userId))) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    // Use service-role client for the read — auth already verified above.
    // This avoids double cookie-based auth and RLS issues.
    const profile = await getCompanyProfilePublic()
    return NextResponse.json(profile)
  } catch (err) {
    console.error('GET /api/settings/company error:', err)
    return NextResponse.json(
      { error: 'Failed to load company profile' },
      { status: 500 }
    )
  }
}

// =============================================================================
// PATCH /api/settings/company
// =============================================================================

export async function PATCH(request: NextRequest) {
  const { authorized, userId } = await verifyAdmin()
  if (!authorized || !userId) {
    return NextResponse.json(
      { error: 'Admin access required' },
      { status: 403 }
    )
  }

  try {
    const body = await request.json()

    // Filter to only accepted fields
    const updates: CompanyProfileUpdate = {}
    for (const [key, value] of Object.entries(body)) {
      if (UPDATABLE_FIELDS.has(key)) {
        (updates as Record<string, unknown>)[key] = value
      }
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { error: 'No valid fields provided' },
        { status: 400 }
      )
    }

    const profile = await updateCompanyProfile(updates)
    return NextResponse.json(profile)
  } catch (err) {
    console.error('PATCH /api/settings/company error:', err)
    return NextResponse.json(
      { error: 'Failed to update company profile' },
      { status: 500 }
    )
  }
}
