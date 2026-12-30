// Everything the Review & send screen shows. Server only. loadReview must never write.

import type { SupabaseClient } from '@supabase/supabase-js'
import { STALE_MS, surveyInputHash } from './auto-documents'
import { getCompanyProfilePublic } from './company-profile'
import { findPriorCustomerSend } from './customer-send-guard'
import { buildReviewIssues, type DocumentsStatus, type ReviewIssue } from './job-review-rules'
import { buildCustomerQuotationView, type CustomerQuotationView } from './quotation-presentation'
import { validateReportCompleteness } from './report-validation'
import { computeCosting, CostingError } from './server-costing'
import { latestQuotation, pickSurvey } from './today-rules'

export interface ReviewPriceSection {
  section_key: string
  survey_type: string
  name: string
  total: number
  /** 0-1 of the ex-VAT total */
  share: number
  adjustment_pct: number
  is_optional: boolean
  is_included: boolean
}

export interface ReviewData {
  job: {
    enquiry_id: string
    survey_id: string | null
    job_number: string
    status: string
    customer: string
    address: string
    email: string | null
    phone: string | null
  }
  documents: { status: DocumentsStatus; error: string | null }
  quotation: null | {
    id: string
    number: string
    status: string
    valid_until: string
    created_at: string
    customer_name: string | null
    customer_address: string | null
    site_address: string | null
    surveyor_name: string | null
    surveyor_qualifications: string | null
    company_name: string | null
    company_phone: string | null
    company_email: string | null
    terms: string | null
    notes: string | null
    view: CustomerQuotationView
    total: number
    deposit: number
  }
  report: null | { id: string; status: string; preview_url: string; editor_url: string }
  price: null | {
    sections: ReviewPriceSection[]
    overheads: number
    subtotal: number
    vat: number
    total: number
    distance_miles: number
    labour_days: number
  }
  price_error: string | null
  issues: ReviewIssue[]
  sent: null | { at: string; to: string }
}

export type Costing = Awaited<ReturnType<typeof computeCosting>>

export const SEND_TEMPLATES = ['report_and_quotation', 'quotation', 'report']

function ok<T>(r: { data: T; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

function priceFrom(costing: Costing): NonNullable<ReviewData['price']> {
  const { payload, travelOverhead } = costing.totals
  const subtotal = payload.subtotalCombined + payload.psoTotal
  return {
    sections: payload.sections.map((s) => {
      const optional = s.isOptional && s.surveyType !== 'site_preparation'
      const counted = !optional || s.isIncluded
      return {
        section_key: s.sectionKey,
        survey_type: s.surveyType,
        name: s.displayName,
        total: s.sectionTotal,
        share: counted && subtotal > 0 ? s.sectionTotal / subtotal : 0,
        adjustment_pct: Number(costing.adjustments[s.sectionKey] || 0),
        is_optional: optional,
        is_included: counted,
      }
    }),
    overheads: payload.psoTotal,
    subtotal,
    vat: payload.vatAmount,
    total: payload.totalInclVat,
    distance_miles: costing.distanceFromOffice,
    labour_days: travelOverhead.labourDays,
  }
}

/** Null when there is no such job. Pass `costing` when it has just been worked out. */
export async function loadReview(
  db: SupabaseClient,
  enquiryId: string,
  costing?: Costing
): Promise<ReviewData | null> {
  const enquiry = ok(
    await db
      .from('enquiries')
      .select('id, enquiry_number, status, client_name, client_email, client_phone, site_address_1, site_city, site_postcode')
      .eq('id', enquiryId)
      .maybeSingle()
  ) as any
  if (!enquiry) return null

  const survey = pickSurvey(
    ok(
      await db
        .from('surveys')
        .select('id, customer_id, project_number, survey_completed, created_at, survey_data, plan_svg_path, capture_source')
        .eq('enquiry_id', enquiryId)
    ) as any[]
  )

  const job: ReviewData['job'] = {
    enquiry_id: enquiry.id,
    survey_id: survey?.id ?? null,
    job_number: survey?.project_number ?? enquiry.enquiry_number,
    status: enquiry.status,
    customer: enquiry.client_name || '',
    address: [enquiry.site_address_1, enquiry.site_city, enquiry.site_postcode].filter(Boolean).join(', '),
    // The send goes to the customer record, so that is the address that counts
    email: survey ? null : enquiry.client_email || null,
    phone: enquiry.client_phone || null,
  }

  if (!survey) {
    return {
      job,
      documents: { status: 'missing', error: null },
      quotation: null,
      report: null,
      price: null,
      price_error: null,
      sent: null,
      issues: buildReviewIssues({
        enquiry_id: enquiryId, survey_id: null, survey_completed: false, email: job.email,
        documents: { status: 'missing', error: null }, quotation: null, live_total: null,
        price_error: null, report: null, report_stale: false, completeness: [], room_names: {}, phone_survey: false,
      }),
    }
  }

  const [customer, quotations, reports, docRow, rooms] = await Promise.all([
    survey.customer_id
      ? db.from('customers').select('email').eq('id', survey.customer_id).maybeSingle().then(ok)
      : null,
    db.from('quotations').select('*').eq('survey_id', survey.id).then(ok),
    db
      .from('survey_reports')
      .select('id, status, sections, sent_at, generated_at')
      .eq('survey_id', survey.id)
      .order('created_at', { ascending: false })
      .limit(1)
      .then(ok),
    db.from('survey_documents').select('*').eq('survey_id', survey.id).maybeSingle().then(ok),
    db.from('survey_rooms').select('*').eq('survey_id', survey.id).order('display_order').then(ok),
  ])
  job.email = (customer as any)?.email || null

  const q = latestQuotation((quotations ?? []) as any[])
  const report = ((reports ?? []) as any[])[0] ?? null
  const row = docRow as any

  let documents: ReviewData['documents']
  if (row?.status === 'running') {
    documents =
      Date.now() - Date.parse(row.started_at) < STALE_MS
        ? { status: 'running', error: null }
        : { status: 'failed', error: 'Preparing the quote and report stopped part way. Try again.' }
  } else if (row?.status === 'failed') {
    documents = { status: 'failed', error: row.error }
  } else {
    documents = { status: q && report ? 'ready' : 'missing', error: null }
  }

  const prior = await findPriorCustomerSend(db, {
    surveyId: survey.id,
    quotationId: q?.id,
    templates: SEND_TEMPLATES,
  })

  let quotation: ReviewData['quotation'] = null
  if (q) {
    const sections = ok(await db.from('quotation_sections').select('*').eq('quotation_id', q.id)) as any[]
    const profile = await getCompanyProfilePublic().catch(() => null)
    const view = buildCustomerQuotationView(
      {
        pso_total: Number(q.pso_total),
        vat_rate: Number(q.vat_rate),
        vat_amount: Number(q.vat_amount),
        total_incl_vat: Number(q.total_incl_vat),
        deposit_percentage: Number(q.deposit_percentage),
        deposit_amount: Number(q.deposit_amount),
      },
      sections.map((s) => ({ ...s, section_total: Number(s.section_total) })),
      q.quotation_number
    )
    quotation = {
      id: q.id,
      number: q.quotation_number,
      status: q.status,
      valid_until: q.valid_until,
      created_at: q.created_at,
      customer_name: q.customer_name,
      customer_address: q.customer_address,
      site_address: q.site_address,
      surveyor_name: q.surveyor_name,
      surveyor_qualifications: q.surveyor_qualifications,
      company_name: q.company_name ?? profile?.name ?? null,
      company_phone: q.company_phone ?? profile?.phone_primary ?? null,
      company_email: q.company_email ?? profile?.email_primary ?? null,
      terms: q.terms ?? profile?.terms_and_conditions ?? null,
      notes: q.notes,
      view,
      total: view.totalInclVat,
      deposit: view.depositAmount,
    }
  }

  const submitted = survey.survey_completed === true
  let price: ReviewData['price'] = null
  let priceError: string | null = null
  // Nothing to compare or adjust once sent, and no point while it is being made
  if (submitted && !prior && documents.status !== 'running') {
    try {
      price = priceFrom(costing ?? (await computeCosting(survey.id)))
    } catch (err) {
      if (!(err instanceof CostingError)) throw err
      priceError = err.message
    }
  }

  // Only trust report_hash if nobody has rewritten the report since the system did
  const stale =
    !!report &&
    !!row?.report_hash &&
    row.report_id === report.id &&
    !(report.generated_at && row.finished_at && Date.parse(report.generated_at) > Date.parse(row.finished_at)) &&
    row.report_hash !== (await surveyInputHash(db, survey.id))

  const roomRows = (rooms ?? []) as any[]
  const data = survey.survey_data ?? {}
  // Read photos from the survey row: loadSurveyPhotos can write
  const photos = (data.photos ?? []) as any[]
  const hasPlan =
    !!survey.plan_svg_path ||
    photos.some((p) => p.category === 'sketch_plan') ||
    !!(report?.sections as any[] | undefined)?.some(
      (s) => s.key === 'sketch_plan' && (s.photos?.length > 0 || !!s.data?.plan_svg_path)
    )

  return {
    job,
    documents,
    quotation,
    report: report && {
      id: report.id,
      status: report.status,
      preview_url: `/report/${report.id}?preview=1`,
      editor_url: `/survey/${survey.id}/report`,
    },
    price,
    price_error: priceError,
    sent: prior && { at: prior.sentAt, to: prior.sentTo },
    issues: buildReviewIssues({
      enquiry_id: enquiryId,
      survey_id: survey.id,
      survey_completed: submitted,
      phone_survey: survey.capture_source === 'native',
      email: job.email,
      documents,
      quotation: q && {
        status: q.status,
        sent_at: q.sent_at,
        responded_at: q.responded_at ?? null,
        total: Number(q.total_incl_vat),
      },
      live_total: price?.total ?? null,
      price_error: priceError,
      report: report && { status: report.status, sent: !!report.sent_at },
      report_stale: stale,
      completeness: validateReportCompleteness(data, roomRows as any, photos as any, hasPlan),
      room_names: Object.fromEntries(roomRows.map((r) => [r.id, r.name])),
    }),
  }
}
