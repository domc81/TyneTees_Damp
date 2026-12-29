/**
 * Creates the ZZTEST jobs the zero-training build is proven on, through the app's
 * own lead -> survey functions. Writes zztest-manifest.json (the purge list).
 *   npx tsx scripts/mobile/zztest-setup.ts
 */
import * as fs from 'fs'
import { setSupabaseOverride } from '../../src/lib/supabase-client'
import { createEnquiry, createSurveyFromEnquiry, updateEnquiryStatus } from '../../src/lib/supabase-data'
import { MANIFEST, OTHER_SURVEYOR, serviceClient, UX_SURVEYOR } from './env'

const JOBS = [
  { key: 'mine', name: 'ZZTEST Mobile Damp', surveyor: UX_SURVEYOR, start: '21:00', end: '22:00' },
  { key: 'other', name: 'ZZTEST Mobile Other', surveyor: OTHER_SURVEYOR, start: '22:00', end: '23:00' },
]

async function main() {
  if (fs.existsSync(MANIFEST)) throw new Error('manifest exists: ZZTEST jobs are already set up')
  const db = serviceClient()
  setSupabaseOverride(db as any)
  const manifest: Record<string, Record<string, string>> = {}
  const save = () => fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + '\n')
  const today = new Date().toISOString().slice(0, 10)

  for (const job of JOBS) {
    const enquiry = await createEnquiry({
      client_name: job.name,
      client_email: 'delivered@resend.dev',
      site_address_1: '1 ZZTEST Street',
      site_city: 'Newcastle upon Tyne',
      site_postcode: 'NE1 1AA',
      survey_type: 'damp',
      proposed_survey_date: today,
      notes: 'ZZTEST: automated test job, please ignore',
      reported_problem: 'ZZTEST damp patch on the front wall',
    })
    manifest[job.key] = { enquiry_id: enquiry.id }
    save()
    const { survey, customer } = await createSurveyFromEnquiry(enquiry.id, null)
    Object.assign(manifest[job.key], { survey_id: survey.id, customer_id: customer.id, project_number: survey.project_number })
    save()
    const assigned = await db.from('surveys').update({ surveyor_id: job.surveyor }).eq('id', survey.id)
    if (assigned.error) throw assigned.error
    const booking = await db
      .from('survey_bookings')
      .insert({
        survey_id: survey.id,
        surveyor_id: job.surveyor,
        customer_name: job.name,
        customer_email: 'delivered@resend.dev',
        customer_address: '1 ZZTEST Street, Newcastle upon Tyne, NE1 1AA',
        booking_date: today,
        start_time: job.start,
        end_time: job.end,
        status: 'scheduled',
        notes: 'ZZTEST booking note',
        created_by: UX_SURVEYOR,
      })
      .select('id')
      .single()
    if (booking.error) throw booking.error
    manifest[job.key].booking_id = booking.data.id
    save()
    await updateEnquiryStatus(enquiry.id, 'booked', null)
  }
  console.log(JSON.stringify(manifest, null, 2))
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
