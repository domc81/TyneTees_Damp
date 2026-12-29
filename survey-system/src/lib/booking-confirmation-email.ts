// =============================================================================
// Booking-confirmed customer email (sent once the survey fee is marked paid).
//
// Server-only. Shared by BOTH mark-paid paths (calendar → mark-paid route,
// pipeline drawer → send-confirmation route) so the customer gets the same
// email whichever screen the office used. Idempotent per booking: a prior
// successful send is never repeated.
// =============================================================================

import type { SupabaseClient } from '@supabase/supabase-js'
import { sendEmail } from '@/lib/email-service'
import { bookingConfirmedAfterPaymentEmail } from '@/lib/email-templates'

const TEMPLATE = 'booking_confirmed_after_payment'

export async function sendBookingConfirmedEmail(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: SupabaseClient<any, any, any>,
  bookingId: string,
  sentByProfileId: string | null
): Promise<'sent' | 'already_sent' | 'no_email' | 'failed'> {
  const { data: prior } = await supabase
    .from('communication_log')
    .select('id')
    .eq('booking_id', bookingId)
    .eq('template_name', TEMPLATE)
    .eq('status', 'sent')
    .limit(1)
  if (prior && prior.length > 0) return 'already_sent'

  const { data: booking } = await supabase
    .from('survey_bookings')
    .select('customer_name, customer_email, customer_address, booking_date, start_time, end_time, surveyor_name')
    .eq('id', bookingId)
    .single()

  if (!booking?.customer_email) return 'no_email'

  const bookingDate = booking.booking_date
    ? new Date(booking.booking_date + 'T12:00:00').toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
      })
    : ''
  const bookingTime = [booking.start_time?.slice(0, 5), booking.end_time?.slice(0, 5)]
    .filter(Boolean).join(' – ')

  try {
    const email = await bookingConfirmedAfterPaymentEmail({
      customerName: booking.customer_name || 'Customer',
      bookingDate,
      bookingTime,
      surveyorName: booking.surveyor_name || 'Our surveyor',
      siteAddress: booking.customer_address || '',
    })
    await sendEmail({
      to: booking.customer_email,
      subject: email.subject,
      html: email.html,
      templateName: TEMPLATE,
      bookingId,
      sentBy: sentByProfileId ?? undefined,
      recipientName: booking.customer_name || 'Customer',
    })
    return 'sent'
  } catch (err) {
    console.error('[booking-confirmation] email failed:', err)
    return 'failed'
  }
}
