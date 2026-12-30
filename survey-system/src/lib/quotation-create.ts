// Quotation snapshot writing, shared by the quotation route and automatic drafting.
// Server only: `db` must be a service-role client.

import type { SupabaseClient } from '@supabase/supabase-js'
import { getCompanyProfilePublic } from '@/lib/company-profile'
import { isNotificationEnabled } from '@/lib/notification-preferences'
import { notifyQuotationGenerated } from '@/lib/notifications-server'
import type { QuotationPayload, QuotationSectionPayload } from '@/lib/costing-summary'

export class QuotationError extends Error {
  constructor(public status: number, message: string) {
    super(message)
  }
}

function moneyColumns(p: QuotationPayload) {
  return {
    subtotal_mandatory: p.subtotalMandatory,
    subtotal_optional: p.subtotalOptional,
    subtotal_combined: p.subtotalCombined,
    pso_total: p.psoTotal,
    vat_rate: p.vatRate,
    vat_amount: p.vatAmount,
    total_incl_vat: p.totalInclVat,
    deposit_percentage: p.depositPercentage,
    deposit_amount: p.depositAmount,
  }
}

function sectionColumns(s: QuotationSectionPayload) {
  return {
    survey_type: s.surveyType,
    section_key: s.sectionKey,
    display_name: s.displayName,
    display_order: s.displayOrder,
    material_total: s.materialTotal,
    labour_total: s.labourTotal,
    section_total: s.sectionTotal,
    is_optional: s.isOptional,
    is_included: s.isIncluded,
  }
}

export async function createQuotation(
  db: SupabaseClient<any, any, any>,
  surveyId: string,
  payload: QuotationPayload
) {
  const { totalInclVat, sections } = payload

  // 1. Survey + customer (surveyor loaded separately from user_profiles)
  const { data: survey, error: surveyErr } = await db
    .from('surveys')
    .select(`
      id, project_number, site_address, site_address_line2, site_city, site_county, site_postcode,
      client_name, customer_id, surveyor_id, enquiry_id,
      customers ( title, first_name, last_name, address_line1, address_line2, city, county, postcode )
    `)
    .eq('id', surveyId)
    .single()

  if (surveyErr || !survey) {
    throw new QuotationError(404, `Survey not found: ${surveyErr?.message || 'no data'}`)
  }

  // Build snapshot strings
  const customer = survey.customers as unknown as {
    title?: string | null; first_name: string; last_name: string;
    address_line1: string; address_line2?: string | null;
    city: string; county?: string | null; postcode: string
  } | null

  const customerName = customer
    ? [customer.title, customer.first_name, customer.last_name].filter(Boolean).join(' ')
    : (survey.client_name || null)

  const customerAddress = customer
    ? [customer.address_line1, customer.address_line2, customer.city, customer.county, customer.postcode]
        .filter(Boolean).join(', ')
    : null

  const siteAddress = [
    survey.site_address,
    survey.site_address_line2,
    survey.site_city,
    survey.site_county,
    survey.site_postcode,
  ].filter(Boolean).join(', ')

  // Load surveyor from user_profiles (surveyor_id now references user_profiles)
  let surveyor: { full_name: string; qualifications?: string | null } | null = null
  if (survey.surveyor_id) {
    const { data: surveyorProfile } = await db
      .from('user_profiles')
      .select('display_name, qualifications')
      .eq('id', survey.surveyor_id)
      .single()
    if (surveyorProfile) {
      surveyor = {
        full_name: surveyorProfile.display_name,
        qualifications: surveyorProfile.qualifications,
      }
    }
  }

  // 2. Load company profile for snapshot
  const profile = await getCompanyProfilePublic()

  // 3. Determine next version number
  const { data: existing } = await db
    .from('quotations')
    .select('version')
    .eq('survey_id', surveyId)
    .order('version', { ascending: false })
    .limit(1)

  const nextVersion = existing && existing.length > 0
    ? existing[0].version + 1
    : 1

  // 4. Insert quotation row (quotation_number + valid_until set by trigger)
  const { data: quotation, error: insertErr } = await db
    .from('quotations')
    .insert({
      survey_id: surveyId,
      version: nextVersion,
      status: 'draft',
      ...moneyColumns(payload),
      validity_days: 30,
      customer_name: customerName,
      customer_address: customerAddress,
      site_address: siteAddress,
      surveyor_name: surveyor?.full_name || null,
      surveyor_qualifications: surveyor?.qualifications || null,
      company_name: profile.name,
      company_phone: profile.phone_primary,
      company_email: profile.email_primary,
      terms: profile.terms_and_conditions || null,
    })
    .select('id, quotation_number, share_token, version, valid_until')
    .single()

  if (insertErr || !quotation) {
    console.error('Quotation insert failed:', insertErr)
    throw new QuotationError(500, `Failed to create quotation: ${insertErr?.message || 'unknown'}`)
  }

  // 5. Insert quotation_sections rows
  if (sections.length > 0) {
    const { error: secErr } = await db
      .from('quotation_sections')
      .insert(sections.map((s) => ({ quotation_id: quotation.id, ...sectionColumns(s) })))

    if (secErr) {
      console.error('Quotation sections insert failed:', secErr)
      const { error: delErr } = await db.from('quotations').delete().eq('id', quotation.id)
      if (delErr) console.error('Quotation cleanup failed:', delErr)
      throw new QuotationError(500, `Failed to create quotation: ${secErr.message}`)
    }
  }

  // Notify admin/office about the new quotation (fire-and-forget)
  isNotificationEnabled('quotation_generated', 'in_app')
    .then(async (enabled) => {
      if (!enabled) return
      await notifyQuotationGenerated(
        { id: quotation.id, quotation_number: quotation.quotation_number },
        { id: surveyId, project_number: survey.project_number, client_name: survey.client_name }
      )
    })
    .catch(err => console.error('Quotation notification failed:', err))

  // Log quotation_generated activity on the linked enquiry (non-blocking)
  if (survey.enquiry_id) {
    try {
      await db
        .from('enquiry_activity')
        .insert({
          enquiry_id: survey.enquiry_id,
          user_id: null,
          activity_type: 'quotation_generated',
          title: `Quotation generated — £${totalInclVat.toFixed(2)}`,
          description: null,
          metadata: {
            quotation_id: quotation.id,
            survey_id: surveyId,
            total: totalInclVat,
          },
        })
    } catch (err) {
      console.error('Enquiry activity log failed (non-blocking):', err)
    }
  }

  return {
    quotationId: quotation.id as string,
    quotationNumber: quotation.quotation_number as string,
    shareToken: quotation.share_token as string,
    version: quotation.version as number,
    validUntil: quotation.valid_until as string,
  }
}

/** Replace a draft's money and sections. False if it is no longer an unsent draft. */
export async function refreshDraftQuotation(
  db: SupabaseClient<any, any, any>,
  quotationId: string,
  payload: QuotationPayload
): Promise<boolean> {
  const { data, error } = await db.rpc('replace_draft_quotation', {
    p_quotation_id: quotationId,
    p_totals: moneyColumns(payload),
    p_sections: payload.sections.map(sectionColumns),
  })
  if (error) throw new Error(`Failed to refresh quotation: ${error.message}`)
  return data === true
}
