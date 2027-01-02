// =============================================================================
// POST /api/payments/[paymentId]/send-confirmation
//
// Sends the customer's booking-confirmed email for a survey fee that has
// already been marked paid (the pipeline drawer records the payment
// client-side, so it calls this afterwards). Idempotent per booking.
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { sendBookingConfirmedEmail } from '@/lib/booking-confirmation-email'

export async function POST(
  _request: NextRequest,
  { params }: { params: { paymentId: string } }
) {
  const cookieStore = cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )

  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (authError || !user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { data: profile } = await supabase
    .from('user_profiles')
    .select('id, role')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .single()

  if (!profile || !['admin', 'office'].includes(profile.role)) {
    return NextResponse.json({ error: 'Forbidden — admin or office role required' }, { status: 403 })
  }

  const { data: payment } = await supabase
    .from('payments')
    .select('payment_type, status, booking_id')
    .eq('id', params.paymentId)
    .single()

  if (!payment) return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
  if (payment.payment_type !== 'survey_fee' || payment.status !== 'paid' || !payment.booking_id) {
    return NextResponse.json({ result: 'not_applicable' })
  }

  const result = await sendBookingConfirmedEmail(supabase, payment.booking_id, profile.id)
  return NextResponse.json({ result })
}
