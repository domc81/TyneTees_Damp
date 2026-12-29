// =============================================================================
// Public Report Page — /report/[reportId]?token=...
//
// PUBLIC — no authentication. Token in query string IS the credential.
// Server Component: fetches data directly from DB using service role key.
// Core content is server-rendered HTML. PhotoLightbox adds JS progressively.
//
// Staff preview — /report/[reportId]?preview=1 (no token): renders the SAME
// page for an authenticated admin/office/surveyor session, so the office can
// see exactly what the customer will receive BEFORE finalising/publishing.
// Preview renders a banner and never records a customer view.
// =============================================================================

import type { Metadata } from 'next'
import { cache } from 'react'
import { createServerClient } from '@supabase/ssr'
import { createClient as createAuthClient } from '@/lib/supabase-server'
import type { ReportSection } from '@/types/survey-report.types'
import { isSectionEmpty } from '@/components/report/utils'
import { getCompanyProfilePublic } from '@/lib/company-profile'
import { getActiveCompanyLocations } from '@/lib/company-locations'
import './report.css'

// Report content can be republished/updated — never serve a cached render.
// (searchParams already forces dynamic rendering; this makes it explicit.)
export const dynamic = 'force-dynamic'

// Section components
import { ReportHeader } from '@/components/report/ReportHeader'
import { ReportFooter } from '@/components/report/ReportFooter'
import { CoverSection } from '@/components/report/CoverSection'
import { AboutUsSection } from '@/components/report/AboutUsSection'
import { SurveyContextSection } from '@/components/report/SurveyContextSection'
import { PropertySection } from '@/components/report/PropertySection'
import { ExecutiveSummarySection } from '@/components/report/ExecutiveSummarySection'
import { ReportGuideSection } from '@/components/report/ReportGuideSection'
import { ExternalInspectionSection } from '@/components/report/ExternalInspectionSection'
import { TextSection } from '@/components/report/TextSection'
import { RoomFindingsSection } from '@/components/report/RoomFindingsSection'
import { ScopeOfWorksSection } from '@/components/report/ScopeOfWorksSection'
import { BoilerplateSection } from '@/components/report/BoilerplateSection'
import { SurveyorProfileSection } from '@/components/report/SurveyorProfileSection'
import { CondensationCausesSection } from '@/components/report/CondensationCausesSection'
import { TreatmentMethodologySection } from '@/components/report/TreatmentMethodologySection'
import { WoodwormTreatmentSection } from '@/components/report/WoodwormTreatmentSection'
import { PhotoLightbox } from '@/components/report/PhotoLightbox'
import { ReportViewTracker } from './client'
import { planPublicUrl } from '@/lib/survey-plan-storage'

// =============================================================================
// Cached company profile — deduplicated across generateMetadata + page render
// =============================================================================

const getCachedProfile = cache(async () => {
  try {
    const p = await getCompanyProfilePublic()
    return {
      name: p.name,
      phone: p.phone_primary || '',
      email: p.email_primary || '',
      website: p.website || '',
      registrationNumber: p.company_registration_number || '',
    }
  } catch {
    return { name: 'Survey System', phone: '', email: '', website: '', registrationNumber: '' }
  }
})

// Company locations for the footer — central record (review pt 9); an empty
// list degrades gracefully (footer falls back to the profile contact only)
const getCachedLocations = cache(async () => {
  try {
    return await getActiveCompanyLocations()
  } catch {
    return []
  }
})

// =============================================================================
// Service-role Supabase client (bypasses RLS — safe because we validate
// the publish_token before returning any report data)
// =============================================================================

function createServiceClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceKey) {
    throw new Error('Supabase service role credentials not configured')
  }

  return createServerClient(url, serviceKey, {
    cookies: {
      get: () => undefined,
      set: () => {},
      remove: () => {},
    },
    // generateMetadata fetches don't inherit force-dynamic's no-store default,
    // so without this the Data Cache can serve stale report/profile data.
    global: {
      fetch: (input, init) => fetch(input, { ...init, cache: 'no-store' }),
    },
  })
}

// =============================================================================
// Staff preview authorisation — cookie session + role check
// =============================================================================

/**
 * True when the request carries an authenticated session with an active staff
 * role. Used ONLY for ?preview=1 — the customer token path never reaches this.
 */
async function isStaffPreviewAuthorised(
  supabase: ReturnType<typeof createServiceClient>
): Promise<boolean> {
  try {
    const auth = createAuthClient()
    const {
      data: { user },
      error,
    } = await auth.auth.getUser()
    if (error || !user) return false

    const { data: profile } = await supabase
      .from('user_profiles')
      .select('role, is_active')
      .eq('user_id', user.id)
      .single()

    return (
      !!profile &&
      profile.is_active !== false &&
      ['admin', 'office', 'surveyor'].includes(profile.role)
    )
  } catch {
    return false
  }
}

// =============================================================================
// Metadata
// =============================================================================

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: { reportId: string }
  searchParams: { [key: string]: string | string[] | undefined }
}): Promise<Metadata> {
  const token = typeof searchParams.token === 'string' ? searchParams.token : ''

  const company = await getCachedProfile()

  try {
    const supabase = createServiceClient()

    const { data: report } = await supabase
      .from('survey_reports')
      .select('survey_id, publish_token')
      .eq('id', params.reportId)
      .single()

    if (report?.publish_token === token && report.survey_id) {
      const { data: survey } = await supabase
        .from('surveys')
        .select('customer_id, survey_type')
        .eq('id', report.survey_id)
        .single()

      if (survey?.customer_id) {
        const { data: customer } = await supabase
          .from('customers')
          .select('first_name, last_name, title')
          .eq('id', survey.customer_id)
          .single()

        if (customer) {
          const name = [customer.title, customer.first_name, customer.last_name]
            .filter(Boolean)
            .join(' ')
          return {
            title: `Survey Report — ${name} | ${company.name}`,
            description: `Your survey report from ${company.name}.`,
            openGraph: {
              title: `Survey Report — ${name}`,
              description: `Your survey report from ${company.name}.`,
              type: 'website',
            },
            robots: { index: false, follow: false },
          }
        }
      }
    }
  } catch {
    // Fall through to default
  }

  return {
    title: `Survey Report | ${company.name}`,
    description: `Survey report from ${company.name}.`,
    robots: { index: false, follow: false },
  }
}

// =============================================================================
// Photo URL resolution
// =============================================================================

function collectPhotoIds(sections: ReportSection[]): string[] {
  const ids: string[] = []

  function walk(secs: ReportSection[]) {
    for (const sec of secs) {
      if (sec.photos && sec.photos.length > 0) ids.push(...sec.photos)
      if (sec.sub_sections && sec.sub_sections.length > 0) walk(sec.sub_sections)
    }
  }

  walk(sections)
  return [...new Set(ids)]
}

function resolvePhotoUrls(
  supabase: ReturnType<typeof createServiceClient>,
  photoIds: string[],
  surveyData: Record<string, unknown> | null
): Record<string, string> {
  if (photoIds.length === 0) return {}

  // Photos live in survey_data.photos JSONB — not in the legacy photos table.
  const allPhotos = (surveyData?.photos as Array<{ id: string; storage_path?: string }>) ?? []
  const photoMap = new Map(allPhotos.map((p) => [p.id, p.storage_path]))

  const urls: Record<string, string> = {}

  for (const id of photoIds) {
    const storagePath = photoMap.get(id)
    if (!storagePath) continue
    const { data: urlData } = supabase.storage
      .from('survey-photos')
      .getPublicUrl(storagePath)
    if (urlData?.publicUrl) {
      urls[id] = urlData.publicUrl
    }
  }

  return urls
}

/** Build a photoId → description map from survey_data.photos metadata. */
function resolvePhotoCaptions(
  photoIds: string[],
  surveyData: Record<string, unknown> | null
): Record<string, string> {
  if (photoIds.length === 0) return {}

  const allPhotos =
    (surveyData?.photos as Array<{ id: string; description?: string }>) ?? []
  const captionMap = new Map(allPhotos.map((p) => [p.id, p.description]))

  const captions: Record<string, string> = {}
  for (const id of photoIds) {
    const caption = captionMap.get(id)
    if (caption) captions[id] = caption
  }
  return captions
}

/** Build a photoId → mime_type map from survey_data.photos metadata. */
function resolvePhotoMimeTypes(
  photoIds: string[],
  surveyData: Record<string, unknown> | null
): Record<string, string> {
  if (photoIds.length === 0) return {}

  const allPhotos =
    (surveyData?.photos as Array<{ id: string; mime_type?: string }>) ?? []
  const mimeMap = new Map(allPhotos.map((p) => [p.id, p.mime_type]))

  const mimes: Record<string, string> = {}
  for (const id of photoIds) {
    const mime = mimeMap.get(id)
    if (mime) mimes[id] = mime
  }
  return mimes
}

// =============================================================================
// Error page — no auth, no data
// =============================================================================

async function InvalidReportPage() {
  const company = await getCachedProfile()
  return (
    <div
      className="min-h-screen bg-white flex items-center justify-center px-6"
      style={{
        fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif",
      }}
    >
      <div className="max-w-md text-center">
        <div className="w-16 h-16 bg-[#F3F4F6] rounded-full flex items-center justify-center mx-auto mb-6">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            className="h-8 w-8 text-[#9CA3AF]"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.5}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
            />
          </svg>
        </div>
        <h1 className="text-lg font-bold text-[#1F2937] mb-2">
          Report Link Invalid
        </h1>
        <p className="text-sm text-[#6B7280] leading-relaxed">
          This report link is invalid or has expired. Please contact {company.name} for a new link.
        </p>
        {(company.phone || company.email) && (
          <div className="mt-6 text-xs text-[#9CA3AF] space-y-0.5">
            {company.phone && <p>{company.phone}</p>}
            {company.email && <p>{company.email}</p>}
          </div>
        )}
      </div>
    </div>
  )
}

// =============================================================================
// Section renderer — key-driven (mirrors PDF renderer approach)
// =============================================================================

function renderSection(
  section: ReportSection,
  photoUrls: Record<string, string>,
  photoCaptions: Record<string, string>,
  photoMimeTypes: Record<string, string> = {}
) {
  if (isSectionEmpty(section)) return null

  switch (section.key) {
    case 'about_us':
      return <AboutUsSection key={section.key} section={section} />

    case 'survey_context':
      return <SurveyContextSection key={section.key} section={section} />

    case 'property':
      return (
        <PropertySection
          key={section.key}
          section={section}
          photoUrls={photoUrls}
        />
      )

    case 'executive_summary':
      return (
        <div key={section.key}>
          <ExecutiveSummarySection section={section} />
          <ReportGuideSection />
        </div>
      )

    case 'external_inspection':
      return (
        <ExternalInspectionSection
          key={section.key}
          section={section}
          photoUrls={photoUrls}
        />
      )

    case 'dpc_findings':
    case 'sub_floor_ventilation':
    case 'party_wall_notification':
      return (
        <TextSection
          key={section.key}
          section={section}
          photoUrls={photoUrls}
        />
      )

    case 'room_findings':
      return (
        <RoomFindingsSection
          key={section.key}
          section={section}
          photoUrls={photoUrls}
          photoCaptions={photoCaptions}
        />
      )

    case 'condensation_causes':
      return <CondensationCausesSection key={section.key} section={section} />

    case 'scope_of_works':
      return <ScopeOfWorksSection key={section.key} section={section} />

    case 'treatment_methodology':
      return <TreatmentMethodologySection key={section.key} section={section} />

    case 'woodworm_treatment_methodology':
      return <WoodwormTreatmentSection key={section.key} section={section} />

    case 'ancillary_items':
    case 'extent_of_survey':
    case 'payment_terms':
      return <BoilerplateSection key={section.key} section={section} />

    case 'surveyor_profile':
      return <SurveyorProfileSection key={section.key} section={section} />

    case 'sketch_plan': {
      const validSketchIds = section.photos.filter((id) => !!photoUrls[id])
      const planPath = section.data?.plan_svg_path
      const planUrl =
        validSketchIds.length === 0 && typeof planPath === 'string' && planPath
          ? planPublicUrl(planPath)
          : null
      if (validSketchIds.length === 0 && !planUrl) return null
      return (
        <section
          key={section.key}
          className="py-8 border-t border-[#E5E7EB] report-section"
          data-section={section.key}
        >
          <h2 className="text-base font-semibold text-[#1F2937] uppercase tracking-wide mb-4">
            {section.title}
          </h2>
          {section.content && (
            <p className="text-sm text-[#374151] leading-relaxed mb-4">{section.content}</p>
          )}
          <div className="space-y-4">
            {(planUrl ? ['generated-plan'] : validSketchIds).map((photoId) => {
              const url = planUrl ?? photoUrls[photoId]
              const mime = photoMimeTypes[photoId] || ''
              const isPdf = mime === 'application/pdf' || url.toLowerCase().endsWith('.pdf')

              if (isPdf) {
                return (
                  <div key={photoId} className="border border-[#E5E7EB] rounded-lg overflow-hidden">
                    <object
                      data={url}
                      type="application/pdf"
                      className="w-full"
                      style={{ height: '600px' }}
                    >
                      <div className="flex items-center justify-center p-8 bg-[#F9FAFB]">
                        <a
                          href={url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#1F2937] text-white text-sm font-medium hover:bg-[#374151] transition-colors"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                          </svg>
                          Download Sketch Plan (PDF)
                        </a>
                      </div>
                    </object>
                  </div>
                )
              }

              return (
                <figure
                  key={photoId}
                  data-lightbox-src={url}
                  data-lightbox-caption="Sketch Plan"
                  className="overflow-hidden rounded-lg border border-[#E5E7EB] shadow-sm cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label="View sketch plan"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={url}
                    alt="Sketch Plan"
                    className="w-full object-contain"
                    loading="lazy"
                  />
                </figure>
              )
            })}
          </div>
        </section>
      )
    }

    default:
      return (
        <TextSection
          key={section.key}
          section={section}
          photoUrls={photoUrls}
        />
      )
  }
}

// =============================================================================
// Main Page
// =============================================================================

export default async function PublicReportPage({
  params,
  searchParams,
}: {
  params: { reportId: string }
  searchParams: { [key: string]: string | string[] | undefined }
}) {
  const { reportId } = params
  const token = typeof searchParams.token === 'string' ? searchParams.token : ''
  const wantsPreview = searchParams.preview === '1'

  if (!token && !wantsPreview) {
    return <InvalidReportPage />
  }

  let supabase: ReturnType<typeof createServiceClient>

  try {
    supabase = createServiceClient()
  } catch {
    return <InvalidReportPage />
  }

  // Load report + validate access
  const { data: report, error: reportError } = await supabase
    .from('survey_reports')
    .select(
      'id, survey_id, status, sections, generated_at, published_at, publish_token'
    )
    .eq('id', reportId)
    .single()

  if (reportError || !report) {
    return <InvalidReportPage />
  }

  // Access control: a valid publish token (customer) OR an authenticated staff
  // session asking for preview. The token gate is unchanged for customers.
  let isPreview = false
  if (token && report.publish_token && report.publish_token === token) {
    // Customer path — token is the credential
  } else if (wantsPreview && (await isStaffPreviewAuthorised(supabase))) {
    isPreview = true
  } else {
    return <InvalidReportPage />
  }

  // Load survey (include survey_data for photo resolution)
  const { data: survey } = await supabase
    .from('surveys')
    .select('id, project_number, survey_type, customer_id, surveyor_id, survey_data')
    .eq('id', report.survey_id)
    .single()

  if (!survey) {
    return <InvalidReportPage />
  }

  // Load customer + surveyor in parallel
  const [customerResult, surveyorResult] = await Promise.all([
    survey.customer_id
      ? supabase
          .from('customers')
          .select(
            'first_name, last_name, title, address_line1, address_line2, city, county, postcode'
          )
          .eq('id', survey.customer_id)
          .single()
      : Promise.resolve({ data: null }),
    survey.surveyor_id
      ? supabase
          .from('user_profiles')
          .select('display_name, qualifications')
          .eq('id', survey.surveyor_id)
          .single()
          .then(res => ({
            data: res.data ? { full_name: res.data.display_name, qualifications: res.data.qualifications } : null,
          }))
      : Promise.resolve({ data: null }),
  ])

  const customerData = customerResult.data
  const surveyorData = surveyorResult.data

  // Build names
  const customerName = customerData
    ? [customerData.title, customerData.first_name, customerData.last_name]
        .filter(Boolean)
        .join(' ')
    : ''

  void surveyorData

  // Load company profile + central locations record
  const company = await getCachedProfile()
  const locations = await getCachedLocations()

  // Resolve photos from survey_data.photos (not the legacy photos table)
  const sections = (report.sections || []) as ReportSection[]
  const allPhotoIds = collectPhotoIds(sections)
  const surveyDataRecord = survey.survey_data as Record<string, unknown> | null

  // Filter to customer-visible photos only (public report)
  const allPhotos = (surveyDataRecord?.photos as Array<{ id: string; visibility?: string }>) ?? []
  const nonCustomerIds = new Set(
    allPhotos
      .filter((p) => p.visibility && p.visibility !== 'customer')
      .map((p) => p.id)
  )
  const photoIds = allPhotoIds.filter((id) => !nonCustomerIds.has(id))

  const photoUrls = resolvePhotoUrls(supabase, photoIds, surveyDataRecord)
  const photoCaptions = resolvePhotoCaptions(photoIds, surveyDataRecord)
  const photoMimeTypes = resolvePhotoMimeTypes(photoIds, surveyDataRecord)

  // Split cover from body sections
  const coverSection = sections.find((s) => s.key === 'cover')
  const contentSections = sections.filter((s) => s.key !== 'cover')

  const surveyType = survey.survey_type || 'damp'

  return (
    <div
      className="min-h-screen bg-white text-[#1F2937]"
      style={{
        fontFamily:
          "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      }}
    >
      {/* Staff preview banner — never part of the customer experience */}
      {isPreview && (
        <div className="bg-[#FEF3C7] border-b border-[#FCD34D] px-4 py-2.5 text-center print:hidden">
          <p className="text-sm text-[#92400E]">
            <strong>Internal preview</strong> — this is exactly what the
            customer will see.
            {report.publish_token
              ? ' The customer link is separate and unaffected.'
              : ' The report has not been published — no customer link exists yet.'}
          </p>
        </div>
      )}

      {/* Sticky brand header */}
      <header className="report-header-bar">
        <ReportHeader company={company} />
      </header>

      {/* Cover section — full bleed with its own styling */}
      {coverSection && (
        <CoverSection
          section={coverSection}
          surveyType={surveyType}
          company={company}
        />
      )}

      {/* Content sections — constrained to 800px, centred */}
      <main>
        <div className="mx-auto max-w-[800px] px-4 sm:px-6">
          {contentSections.map((section) =>
            renderSection(section, photoUrls, photoCaptions, photoMimeTypes)
          )}
        </div>
      </main>

      {/* Footer */}
      <footer className="report-footer-bar">
        <ReportFooter
          customerName={customerName}
          company={company}
          locations={locations}
          reportId={report.id}
          projectNumber={survey.project_number ?? null}
          generatedAt={report.generated_at ?? null}
        />
      </footer>

      {/* Analytics beacon — fires on page load, non-blocking.
          Never rendered in staff preview: internal views must not pollute
          view_count / first_viewed_at (they signal CUSTOMER engagement). */}
      {!isPreview && <ReportViewTracker reportId={report.id} token={token} />}

      {/* Client component — progressive enhancement for photo lightbox */}
      <PhotoLightbox />
    </div>
  )
}
