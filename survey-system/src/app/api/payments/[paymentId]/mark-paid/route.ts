// =============================================================================
// Mark Payment as Paid — POST /api/payments/[paymentId]/mark-paid
//
// Authenticated — office staff marks a payment as received.
// Updates payment status, confirms booking (for survey fees), and
// marks enquiry as won (for deposits).
// =============================================================================

import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { sendBookingConfirmedEmail } from '@/lib/booking-confirmation-email'

export async function POST(
  request: NextRequest,
  { params }: { params: { paymentId: string } }
) {
  const cookieStore = cookies()
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { cookies: { getAll: () => cookieStore.getAll(), setAll: () => {} } }
  )

  // Verify authentication and role (admin/office only)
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

  const body = await request.json()
  const { method, referenceNote } = body as { method: string; referenceNote?: string }

  const validMethods = ['bank_transfer', 'card_phone', 'cash', 'cheque', 'online']
  if (!method || !validMethods.includes(method)) {
    return NextResponse.json({ error: 'Invalid payment method' }, { status: 400 })
  }

  const paymentId = params.paymentId
  const now = new Date().toISOString()

  // Fetch payment
  const { data: payment, error: fetchError } = await supabase
    .from('payments')
    .select('*')
    .eq('id', paymentId)
    .single()

  if (fetchError || !payment) {
    return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
  }

  if (payment.status !== 'pending') {
    return NextResponse.json({ error: `Payment is already ${payment.status}` }, { status: 400 })
  }

  // Update payment
  const { data: updated, error: updateError } = await supabase
    .from('payments')
    .update({
      status: 'paid',
      payment_method: method,
      // FK targets user_profiles.id — never the auth user id
      recorded_by: profile.id,
      recorded_at: now,
      paid_at: now,
      reference_note: referenceNote || null,
    })
    .eq('id', paymentId)
    .select()
    .single()

  if (updateError) {
    return NextResponse.json({ error: 'Failed to update payment' }, { status: 500 })
  }

  // Post-payment actions
  if (payment.payment_type === 'survey_fee' && payment.booking_id) {
    // Confirm the provisional booking
    await supabase
      .from('survey_bookings')
      .update({ status: 'scheduled' })
      .eq('id', payment.booking_id)
      .eq('status', 'provisional')

    // Transition enquiry from awaiting_payment → booked
    const { data: bookingForEnquiry } = await supabase
      .from('survey_bookings')
      .select('survey_id')
      .eq('id', payment.booking_id)
      .single()

    if (bookingForEnquiry?.survey_id) {
      const { data: surveyForEnquiry } = await supabase
        .from('surveys')
        .select('enquiry_id')
        .eq('id', bookingForEnquiry.survey_id)
        .single()

      if (surveyForEnquiry?.enquiry_id) {
        await supabase
          .from('enquiries')
          .update({ status: 'booked' })
          .eq('id', surveyForEnquiry.enquiry_id)
          .in('status', ['awaiting_payment', 'new'])
      }
    }

    // Send booking confirmation email to customer (shared, idempotent)
    await sendBookingConfirmedEmail(supabase, payment.booking_id, profile.id)
  }

  if (payment.payment_type === 'deposit' && payment.quotation_id) {
    // Find the enquiry linked to this quotation's survey and mark as won
    const { data: quotation } = await supabase
      .from('quotations')
      .select('survey_id')
      .eq('id', payment.quotation_id)
      .single()

    if (quotation?.survey_id) {
      const { data: survey } = await supabase
        .from('surveys')
        .select('enquiry_id')
        .eq('id', quotation.survey_id)
        .single()

      if (survey?.enquiry_id) {
        await supabase
          .from('enquiries')
          .update({ won_at: now })
          .eq('id', survey.enquiry_id)
      }
    }
  }

  return NextResponse.json({ payment: updated })
}
