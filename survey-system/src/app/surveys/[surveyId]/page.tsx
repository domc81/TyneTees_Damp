'use client'

import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import Link from 'next/link'
import { useSmartBack } from '@/hooks/useSmartBack'
import {
  ArrowLeft,
  Droplets,
  Bug,
  Wind,
  ClipboardList,
  Calculator,
  FileText,
  HardHat,
  MapPin,
  User,
  Calendar,
  Cloud,
  Check,
  AlertCircle,
  Copy,
  Eye,
  Receipt,
  Clock,
  Send,
  CheckCircle,
  XCircle,
  CalendarClock,
  X,
  Loader2,
  PackageCheck,
} from 'lucide-react'
import { ProtectedRoute } from '@/components/ProtectedRoute'
import Layout from '@/components/layout'
import type { Survey } from '@/types/database.types'
import { getSurvey as getSupabaseSurvey, updateSurvey } from '@/lib/supabase-data'
import { getSupabase } from '@/lib/supabase-client'
import { hasLocalMirror } from '@/lib/offline/local-data'
import { primarySurveyTypeFromTags } from '@/lib/survey-tags'
import { getBookingBySurveyId, createBooking } from '@/lib/calendar-data'
import type { SurveyBooking } from '@/lib/calendar-types'
import { SlotPicker } from '@/components/calendar/SlotPicker'
import type { SelectedSlot } from '@/components/calendar/SlotPicker'
import { useAuth } from '@/context/AuthContext'

// ─── Quotation types & config ────────────────────────────────────────────────

interface QuotationSummary {
  id: string
  quotation_number: string
  version: number
  share_token: string
  status: 'draft' | 'sent' | 'viewed' | 'accepted' | 'declined'
  total_incl_vat: number
  created_at: string
  valid_until: string
  view_count: number
  last_viewed_at: string | null
}

const QUOTATION_STATUS_CONFIG: Record<string, { bg: string; text: string; border: string; label: string; Icon: React.FC<{ className?: string }> }> = {
  draft:    { bg: 'bg-gray-500/10',    text: 'text-gray-400',    border: 'border-gray-400/30',    label: 'Draft',    Icon: Clock },
  sent:     { bg: 'bg-blue-500/10',    text: 'text-blue-400',    border: 'border-blue-400/30',    label: 'Sent',     Icon: Send },
  viewed:   { bg: 'bg-purple-500/10',  text: 'text-purple-400',  border: 'border-purple-400/30',  label: 'Viewed',   Icon: Eye },
  accepted: { bg: 'bg-emerald-500/10', text: 'text-emerald-400', border: 'border-emerald-400/30', label: 'Accepted', Icon: CheckCircle },
  declined: { bg: 'bg-red-500/10',     text: 'text-red-400',     border: 'border-red-400/30',     label: 'Declined', Icon: XCircle },
}

function formatCurrency(value: number) {
  return new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP', minimumFractionDigits: 2 }).format(value)
}

function formatDateShort(dateStr: string) {
  return new Date(dateStr).toLocaleDateString('en-GB')
}

function formatDateTimeLong(dateStr: string) {
  return new Date(dateStr).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

// ─── Survey tag display config ────────────────────────────────────────────────

const TAG_LABELS: Record<string, string> = {
  damp:                        'Damp',
  rising_damp:                 'Rising Damp',
  condensation:                'Condensation',
  black_mould:                 'Black Mould',
  timber_decay:                'Timber Decay',
  dry_rot:                     'Dry Rot',
  wet_rot:                     'Wet Rot',
  cellar_fungus:               'Cellar Fungus',
  white_pore_fungus:           'White Pore Fungus',
  woodworm:                    'Woodworm',
  common_furniture_beetle:     'Common Furniture Beetle',
  deathwatch_beetle:           'Deathwatch Beetle',
  house_longhorn:              'House Longhorn Beetle',
  powderpost_beetle:           'Powderpost Beetle',
  active_woodworm:             'Active Woodworm',
  external_wet_rot:            'External Wet Rot',
  defective_rainwater_goods:   'Defective Rainwater Goods',
  roof_defects:                'Roof Defects',
}

// Colour by category — grouped by what issue type produces each tag
const TAG_COLOURS: Record<string, { bg: string; text: string; border: string }> = {
  // Damp (blue)
  damp:                        { bg: 'bg-blue-500/15',   text: 'text-blue-300',   border: 'border-blue-400/30' },
  rising_damp:                 { bg: 'bg-blue-500/15',   text: 'text-blue-300',   border: 'border-blue-400/30' },
  // Condensation (purple)
  condensation:                { bg: 'bg-purple-500/15', text: 'text-purple-300', border: 'border-purple-400/30' },
  black_mould:                 { bg: 'bg-purple-500/15', text: 'text-purple-300', border: 'border-purple-400/30' },
  // Timber (amber)
  timber_decay:                { bg: 'bg-amber-500/15',  text: 'text-amber-300',  border: 'border-amber-400/30' },
  dry_rot:                     { bg: 'bg-amber-500/15',  text: 'text-amber-300',  border: 'border-amber-400/30' },
  wet_rot:                     { bg: 'bg-amber-500/15',  text: 'text-amber-300',  border: 'border-amber-400/30' },
  cellar_fungus:               { bg: 'bg-amber-500/15',  text: 'text-amber-300',  border: 'border-amber-400/30' },
  white_pore_fungus:           { bg: 'bg-amber-500/15',  text: 'text-amber-300',  border: 'border-amber-400/30' },
  // Woodworm (red)
  woodworm:                    { bg: 'bg-red-500/15',    text: 'text-red-300',    border: 'border-red-400/30' },
  common_furniture_beetle:     { bg: 'bg-red-500/15',    text: 'text-red-300',    border: 'border-red-400/30' },
  deathwatch_beetle:           { bg: 'bg-red-500/15',    text: 'text-red-300',    border: 'border-red-400/30' },
  house_longhorn:              { bg: 'bg-red-500/15',    text: 'text-red-300',    border: 'border-red-400/30' },
  powderpost_beetle:           { bg: 'bg-red-500/15',    text: 'text-red-300',    border: 'border-red-400/30' },
  active_woodworm:             { bg: 'bg-red-500/15',    text: 'text-red-300',    border: 'border-red-400/30' },
  // External (slate)
  external_wet_rot:            { bg: 'bg-slate-500/15',  text: 'text-slate-300',  border: 'border-slate-400/30' },
  defective_rainwater_goods:   { bg: 'bg-slate-500/15',  text: 'text-slate-300',  border: 'border-slate-400/30' },
  roof_defects:                { bg: 'bg-slate-500/15',  text: 'text-slate-300',  border: 'border-slate-400/30' },
}

const DEFAULT_TAG_COLOUR = { bg: 'bg-white/10', text: 'text-white/60', border: 'border-white/20' }

const surveyTypeConfig: Record<string, { icon: typeof Droplets; color: string; bgColor: string; label: string }> = {
  damp: { icon: Droplets, color: 'text-blue-400', bgColor: 'bg-blue-500/20 border-blue-400/30', label: 'Damp Survey' },
  timber: { icon: Bug, color: 'text-amber-400', bgColor: 'bg-amber-500/20 border-amber-400/30', label: 'Timber Survey' },
  woodworm: { icon: Bug, color: 'text-amber-300', bgColor: 'bg-amber-500/20 border-amber-400/30', label: 'Woodworm Survey' },
  condensation: { icon: Wind, color: 'text-cyan-400', bgColor: 'bg-cyan-500/20 border-cyan-400/30', label: 'Condensation Survey' },
}

function formatSlotDate(dateStr: string): string {
  return new Date(dateStr + 'T12:00:00').toLocaleDateString('en-GB', {
    weekday: 'short', day: 'numeric', month: 'short', year: 'numeric',
  })
}

export default function SurveyDetailPage({ params }: { params: { surveyId: string } }) {
  const goBack = useSmartBack('/surveys')
  const { user, profile, role } = useAuth()
  const [survey, setSurvey] = useState<Survey | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [reportStatus, setReportStatus] = useState<string | null>(null)
  const [quotation, setQuotation] = useState<QuotationSummary | null>(null)
  const [booking, setBooking] = useState<SurveyBooking | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)
  const [showBookingPicker, setShowBookingPicker] = useState(false)
  const [selectedSlot, setSelectedSlot] = useState<SelectedSlot | null>(null)
  const [isBooking, setIsBooking] = useState(false)
  const [cfRef, setCfRef] = useState('')
  const [cfSaving, setCfSaving] = useState(false)

  useEffect(() => {
    async function loadSurvey() {
      try {
        setIsLoading(true)
        const data = await getSupabaseSurvey(params.surveyId)

        // getSurvey() swallows network errors and returns null, so offline this
        // is indistinguishable from "not found". This hub is online-only; if the
        // survey has a local mirror, land on the offline-capable wizard instead
        // of dead-ending. (Read-only existence check — office data stays online.)
        if (!data && (await hasLocalMirror(params.surveyId))) {
          // Hard replace, not router.replace — offline, a soft navigation burns
          // a doomed RSC fetch first; a document navigation hits the SW cache.
          window.location.replace(`/survey/${params.surveyId}/wizard`)
          return // keep the spinner up while the redirect happens
        }

        setSurvey(data)
        setCfRef(data?.cf_project_reference ?? '')

        if (data) {
          const supabase = getSupabase()
          if (supabase) {
            const [{ data: report }, { data: q }, bookingData] = await Promise.all([
              supabase
                .from('survey_reports')
                .select('status')
                .eq('survey_id', data.id)
                .order('created_at', { ascending: false })
                .limit(1)
                .single(),
              supabase
                .from('quotations')
                .select('id, quotation_number, version, share_token, status, total_incl_vat, created_at, valid_until, view_count, last_viewed_at')
                .eq('survey_id', data.id)
                .order('created_at', { ascending: false })
                .limit(1)
                .single(),
              getBookingBySurveyId(data.id),
            ])
            if (report) setReportStatus(report.status)
            if (q) setQuotation(q as QuotationSummary)
            if (bookingData) setBooking(bookingData)
          }
        }
        setIsLoading(false)
      } catch (err) {
        console.error('Error loading survey:', err)
        if (await hasLocalMirror(params.surveyId)) {
          window.location.replace(`/survey/${params.surveyId}/wizard`)
          return // keep the spinner up while the redirect happens
        }
        setError('Failed to load survey')
        setIsLoading(false)
      }
    }
    loadSurvey()
  }, [params.surveyId])

  if (isLoading) {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="flex items-center justify-center py-32">
            <div className="text-center">
              <div className="spinner mx-auto mb-4" />
              <p className="text-white/60">Loading survey...</p>
            </div>
          </div>
        </Layout>
      </ProtectedRoute>
    )
  }

  if (error || !survey) {
    return (
      <ProtectedRoute>
        <Layout>
          <div className="flex items-center justify-center py-32">
            <div className="text-center">
              <AlertCircle className="w-12 h-12 text-white/30 mx-auto mb-4" />
              <h2 className="text-xl font-semibold text-white">
                {error || 'Survey not found'}
              </h2>
              <button type="button" onClick={goBack} className="btn-primary mt-6">
                Back
              </button>
            </div>
          </div>
        </Layout>
      </ProtectedRoute>
    )
  }

  async function handleConfirmBooking() {
    if (!selectedSlot || !survey) return
    setIsBooking(true)
    try {
      const customerAddress = [
        survey.site_address,
        survey.site_address_line2,
        survey.site_city,
        survey.site_county,
        survey.site_postcode,
      ].filter(Boolean).join(', ')

      await createBooking({
        surveyId: survey.id,
        surveyorId: selectedSlot.surveyorId,
        customerName: survey.client_name || 'Unknown',
        customerPhone: survey.customer?.phone || null,
        customerEmail: survey.customer?.email || null,
        customerAddress,
        bookingDate: selectedSlot.date,
        startTime: selectedSlot.startTime,
        endTime: selectedSlot.endTime,
        notes: survey.notes || null,
        createdBy: profile?.id || user?.id || '',
      })

      await updateSurvey(survey.id, {
        surveyor_id: selectedSlot.surveyorId,
        survey_date: selectedSlot.date,
      })

      // Refresh booking display
      const refreshed = await getBookingBySurveyId(survey.id)
      setBooking(refreshed)
      setShowBookingPicker(false)
      setSelectedSlot(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error'
      toast.error('Failed to book appointment. Please try again.')
    } finally {
      setIsBooking(false)
    }
  }

  async function handleSaveCfRef() {
    if (!survey) return
    const trimmed = cfRef.trim()
    if (trimmed === (survey.cf_project_reference ?? '')) return
    setCfSaving(true)
    const updated = await updateSurvey(survey.id, { cf_project_reference: trimmed || null })
    setCfSaving(false)
    if (updated) {
      setSurvey(prev => (prev ? { ...prev, cf_project_reference: trimmed || null } : prev))
      setCfRef(trimmed)
      toast.success(trimmed ? 'CF Project Reference saved' : 'CF Project Reference cleared')
    } else {
      setCfRef(survey.cf_project_reference ?? '')
      toast.error('Failed to save CF Project Reference')
    }
  }

  function handleCopyLink() {
    if (!quotation) return
    navigator.clipboard.writeText(`${window.location.origin}/q/${quotation.share_token}`)
    setCopiedLink(true)
    setTimeout(() => setCopiedLink(false), 2500)
  }

  const config = surveyTypeConfig[primarySurveyTypeFromTags(survey.survey_tags)] || surveyTypeConfig.damp
  const Icon = config.icon
  const isComplete = survey.survey_completed || false
  const reportedProblem = survey.reported_problem_override || survey.reported_problem

  // Survey date and weather live in the JSONB survey_data.site_details (set by wizard),
  // with top-level columns as fallback (set at survey creation time).
  const siteDetails = (survey.survey_data as any)?.site_details
  const surveyDate = siteDetails?.inspection_date || survey.survey_date
  const weatherConditions = siteDetails?.weather_conditions || survey.weather_conditions

  return (
    <ProtectedRoute>
      <Layout>
        <div className="space-y-6">
          {/* ── Header ── */}
          <div>
            <button
              type="button"
              onClick={goBack}
              className="inline-flex items-center gap-2 text-sm text-white/50 hover:text-white transition-colors mb-4"
            >
              <ArrowLeft className="w-4 h-4" />
              Back
            </button>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-xl ${config.bgColor} border`}>
                  <Icon className={`w-6 h-6 ${config.color}`} />
                </div>
                <div>
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="text-sm font-mono text-white/50">
                      {survey.project_number}
                    </span>
                    <span className={`badge ${config.bgColor} ${config.color} border`}>
                      {config.label}
                    </span>
                    {isComplete ? (
                      <span className="badge bg-emerald-500/20 border-emerald-400/30 text-emerald-300 border">
                        <Check className="w-3.5 h-3.5 mr-1" />
                        Survey Complete
                      </span>
                    ) : (
                      <span className="badge bg-amber-500/20 border-amber-400/30 text-amber-300 border">
                        Not Completed
                      </span>
                    )}
                  </div>
                  <h1 className="text-2xl font-bold text-white mt-1">
                    {survey.client_name || 'Unknown Client'}
                  </h1>
                  {survey.enquiry_id && (role === 'admin' || role === 'office') && (
                    <Link
                      href={`/jobs/${survey.enquiry_id}`}
                      className="inline-flex min-h-11 items-center text-sm text-white/70 underline underline-offset-4 hover:text-white"
                    >
                      Open job
                    </Link>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* ── Finding Tags ── */}
          {survey.survey_tags && survey.survey_tags.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {survey.survey_tags.map((tag) => {
                const colour = TAG_COLOURS[tag] ?? DEFAULT_TAG_COLOUR
                const label = TAG_LABELS[tag] ?? tag.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase())
                return (
                  <span
                    key={tag}
                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border ${colour.bg} ${colour.text} ${colour.border}`}
                  >
                    {label}
                  </span>
                )
              })}
            </div>
          )}

          {/* ── Survey Appointment ── */}
          <div className="glass-card">
            <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
              <Clock className="w-4 h-4 text-white/50" />
              <h3 className="font-semibold text-white">Survey Appointment</h3>
            </div>
            <div className="p-6">
              {booking && booking.status !== 'cancelled' ? (
                /* Active booking — show details */
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <p className="text-sm text-white/50">Surveyor</p>
                    <p className="font-medium text-white">{booking.surveyor_name || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-white/50">Date</p>
                    <p className="font-medium text-white">
                      {formatSlotDate(booking.booking_date)}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-white/50">Time</p>
                    <p className="font-medium text-white">
                      {booking.start_time?.slice(0, 5) || '—'} – {booking.end_time?.slice(0, 5) || '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-white/50">Status</p>
                    <span className={`inline-flex items-center mt-1 px-2.5 py-1 rounded-full text-xs font-medium border ${
                      booking.status === 'scheduled'
                        ? 'bg-blue-500/15 text-blue-300 border-blue-400/30'
                        : booking.status === 'completed'
                          ? 'bg-emerald-500/15 text-emerald-300 border-emerald-400/30'
                          : booking.status === 'no_show'
                            ? 'bg-red-500/15 text-red-300 border-red-400/30'
                            : 'bg-white/10 text-white/60 border-white/20'
                    }`}>
                      {booking.status === 'scheduled'
                        ? 'Booked'
                        : booking.status.charAt(0).toUpperCase() + booking.status.slice(1).replace('_', ' ')}
                    </span>
                  </div>
                </div>
              ) : showBookingPicker ? (
                /* Inline slot picker */
                <div className="space-y-4">
                  {booking?.status === 'cancelled' && (
                    <div className="flex items-center gap-2 text-sm text-amber-300/70 mb-2">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border bg-red-500/15 text-red-300 border-red-400/30">
                        Previous booking cancelled
                      </span>
                    </div>
                  )}
                  <SlotPicker
                    onSlotSelected={setSelectedSlot}
                    selectedSlot={selectedSlot}
                  />
                  {selectedSlot && (
                    <div className="flex items-center gap-3 p-4 rounded-xl bg-emerald-500/10 border border-emerald-400/20">
                      <Check className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                      <p className="text-sm text-emerald-300">
                        <span className="font-semibold text-white">{selectedSlot.surveyorName}</span>
                        {' · '}
                        <span className="font-semibold text-white">{formatSlotDate(selectedSlot.date)}</span>
                        {' · '}
                        <span className="font-semibold text-white">{selectedSlot.startTime} – {selectedSlot.endTime}</span>
                      </p>
                    </div>
                  )}
                  <div className="flex gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => { setShowBookingPicker(false); setSelectedSlot(null) }}
                      disabled={isBooking}
                      className="btn-secondary flex items-center gap-2 text-sm disabled:opacity-50"
                    >
                      <X className="w-4 h-4" />
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={handleConfirmBooking}
                      disabled={!selectedSlot || isBooking}
                      className="btn-primary flex items-center gap-2 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {isBooking ? (
                        <><Loader2 className="w-4 h-4 animate-spin" />Booking...</>
                      ) : (
                        <><CalendarClock className="w-4 h-4" />Confirm Booking</>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                /* No booking (or cancelled) — prompt to book */
                <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                  <div className="flex-1">
                    {booking?.status === 'cancelled' ? (
                      <>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium border bg-red-500/15 text-red-300 border-red-400/30">
                            Cancelled
                          </span>
                          <span className="text-white/50 text-xs line-through">
                            {booking.surveyor_name} · {formatSlotDate(booking.booking_date)} · {booking.start_time?.slice(0, 5) || '—'}–{booking.end_time?.slice(0, 5) || '—'}
                          </span>
                        </div>
                        <p className="text-white/40 text-xs">Book a new appointment below.</p>
                      </>
                    ) : (
                      <>
                        <p className="text-white/60 text-sm">No survey appointment booked</p>
                        <p className="text-white/40 text-xs mt-1">Schedule a time with an available surveyor.</p>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowBookingPicker(true)}
                    className="btn-secondary flex items-center gap-2 text-sm px-4 py-2 whitespace-nowrap"
                  >
                    <Calendar className="w-4 h-4" />
                    {booking?.status === 'cancelled' ? 'Rebook Appointment' : 'Book Appointment'}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* ── Survey Information ── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Client Details */}
            <div className="glass-card">
              <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
                <User className="w-4 h-4 text-white/50" />
                <h3 className="font-semibold text-white">Client Details</h3>
              </div>
              <div className="p-6 space-y-4">
                <InfoRow label="Name" value={survey.client_name || '-'} />
                <InfoRow label="Email" value={survey.customer?.email || '-'} />
                <InfoRow label="Phone" value={survey.customer?.phone || '-'} />
                {(() => {
                  // Correspondence address — shown only when it differs from
                  // the site address (landlord/agent case, review pt 10)
                  const c = survey.customer
                  if (!c?.address_line1) return null
                  const corr = [c.address_line1, c.address_line2, c.city, c.county, c.postcode]
                    .map(p => (p ?? '').trim()).filter(Boolean).join(', ')
                  const site = [survey.site_address, survey.site_address_line2, survey.site_city, survey.site_county, survey.site_postcode]
                    .map(p => (p ?? '').trim()).filter(Boolean).join(', ')
                  const norm = (a: string) => a.toLowerCase().replace(/[\s,]+/g, ' ').trim()
                  if (norm(corr) === norm(site)) return null
                  return (
                    <InfoRow label="Correspondence address" value={corr} />
                  )
                })()}
              </div>
            </div>

            {/* Site Address */}
            <div className="glass-card">
              <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-white/50" />
                <h3 className="font-semibold text-white">Site Address</h3>
              </div>
              <div className="p-6 space-y-4">
                <InfoRow label="Address" value={survey.site_address} />
                {survey.site_address_line2 && (
                  <InfoRow label="" value={survey.site_address_line2} />
                )}
                <InfoRow label="City" value={survey.site_city || '-'} />
                <InfoRow label="County" value={survey.site_county || '-'} />
                <InfoRow label="Postcode" value={survey.site_postcode} />
              </div>
            </div>

            {/* Survey Metadata */}
            <div className="glass-card">
              <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
                <Calendar className="w-4 h-4 text-white/50" />
                <h3 className="font-semibold text-white">Survey Details</h3>
              </div>
              <div className="p-6 space-y-4">
                <InfoRow
                  label="Survey Date"
                  value={surveyDate
                    ? new Date(surveyDate).toLocaleDateString('en-GB')
                    : '-'}
                />
                <InfoRow label="Weather" value={weatherConditions
                  ? weatherConditions.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())
                  : '-'} />
                <InfoRow label="Reference" value={survey.project_number} />
                <div>
                  <p className="text-sm text-white/50">CF Project Reference</p>
                  <div className="mt-1 flex items-center gap-2">
                    <input
                      type="text"
                      value={cfRef}
                      onChange={(e) => setCfRef(e.target.value)}
                      onBlur={handleSaveCfRef}
                      onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur() }}
                      disabled={cfSaving}
                      autoComplete="off"
                      placeholder="Add the Contractor Foreman project ID"
                      className="w-full px-3 py-2 rounded-xl bg-white/5 border border-white/15 text-sm text-white placeholder-white/30 focus:outline-none focus:border-white/40 disabled:opacity-50"
                    />
                    {cfSaving && <Loader2 className="w-4 h-4 text-white/40 animate-spin shrink-0" />}
                  </div>
                </div>
                {reportStatus && (
                  <div>
                    <p className="text-sm text-white/50">Report Status</p>
                    <span className={`badge mt-1 border ${
                      reportStatus === 'draft' ? 'bg-white/10 border-white/20 text-white/70' :
                      reportStatus === 'generated' ? 'bg-blue-500/20 border-blue-400/30 text-blue-300' :
                      reportStatus === 'reviewed' ? 'bg-amber-500/20 border-amber-400/30 text-amber-300' :
                      reportStatus === 'finalised' ? 'bg-emerald-500/20 border-emerald-400/30 text-emerald-300' : ''
                    }`}>
                      {reportStatus.charAt(0).toUpperCase() + reportStatus.slice(1)}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* Notes & Reported Problem */}
            <div className="glass-card">
              <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-white/50" />
                <h3 className="font-semibold text-white">Notes</h3>
              </div>
              <div className="p-6 space-y-4">
                {reportedProblem && (
                  <div>
                    <p className="text-sm text-white/50 mb-1">Reported Problem</p>
                    <p className="text-white/80">{reportedProblem}</p>
                  </div>
                )}
                <div>
                  <p className="text-sm text-white/50 mb-1">Survey Notes</p>
                  <p className="text-white/80">
                    {survey.notes || 'No notes added.'}
                  </p>
                </div>
                {booking?.notes && booking.notes.trim() !== (survey.notes || '').trim() && (
                  <div>
                    <p className="text-sm text-white/50 mb-1">Booking Notes (internal)</p>
                    <p className="text-white/80 whitespace-pre-line">{booking.notes}</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* ── Quotation ── */}
          {quotation ? (() => {
            const qStatus = QUOTATION_STATUS_CONFIG[quotation.status] ?? QUOTATION_STATUS_CONFIG.draft
            const QIcon = qStatus.Icon
            const isExpired = new Date(quotation.valid_until) < new Date()
            return (
              <div className="glass-card">
                <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-white/50" />
                    <h3 className="font-semibold text-white">Quotation</h3>
                  </div>
                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${qStatus.bg} ${qStatus.text} ${qStatus.border}`}>
                    <QIcon className="w-3 h-3" />
                    {qStatus.label}
                  </span>
                </div>
                <div className="p-6">
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5">
                    <div>
                      <p className="text-xs text-white/50 mb-0.5">Reference</p>
                      <p className="font-medium text-white text-sm">{quotation.quotation_number} <span className="text-white/40">v{quotation.version}</span></p>
                    </div>
                    <div>
                      <p className="text-xs text-white/50 mb-0.5">Total (inc. VAT)</p>
                      <p className="font-bold text-brand-300">{formatCurrency(quotation.total_incl_vat)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-white/50 mb-0.5">Generated</p>
                      <p className="font-medium text-white text-sm">{formatDateShort(quotation.created_at)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-white/50 mb-0.5">Valid Until</p>
                      <p className={`font-medium text-sm ${isExpired ? 'text-red-400' : 'text-white'}`}>
                        {formatDateShort(quotation.valid_until)}
                        {isExpired && <span className="ml-1 text-xs font-normal">(Expired)</span>}
                      </p>
                    </div>
                  </div>
                  {quotation.view_count > 0 && (
                    <p className="text-sm text-white/50 mb-4 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-purple-400" />
                      Viewed {quotation.view_count} time{quotation.view_count !== 1 ? 's' : ''}
                      {quotation.last_viewed_at && <>, last on {formatDateTimeLong(quotation.last_viewed_at)}</>}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-3">
                    <Link
                      href={`/survey/${params.surveyId}/quotation/${quotation.id}`}
                      className="btn-secondary flex items-center gap-2 text-sm px-4 py-2"
                    >
                      <Eye className="w-4 h-4" />
                      View Quotation
                    </Link>
                    <button
                      onClick={handleCopyLink}
                      className="btn-secondary flex items-center gap-2 text-sm px-4 py-2"
                    >
                      {copiedLink ? (
                        <><Check className="w-4 h-4 text-emerald-400" />Copied!</>
                      ) : (
                        <><Copy className="w-4 h-4" />Copy Customer Link</>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            )
          })() : (
            <div className="glass-card">
              <div className="px-6 py-4 border-b border-white/10 flex items-center gap-2">
                <Receipt className="w-4 h-4 text-white/50" />
                <h3 className="font-semibold text-white">Quotation</h3>
              </div>
              <div className="p-6 flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="flex-1">
                  <p className="text-white/60 text-sm">No quotation has been generated yet.</p>
                  <p className="text-white/40 text-xs mt-1">Complete the costing then use the &ldquo;Generate Quotation&rdquo; button to create one.</p>
                </div>
                {isComplete && (
                  <Link
                    href={`/survey/${params.surveyId}/costing`}
                    className="btn-secondary flex items-center gap-2 text-sm px-4 py-2 whitespace-nowrap"
                  >
                    <Calculator className="w-4 h-4" />
                    Go to Costing
                  </Link>
                )}
              </div>
            </div>
          )}

          {/* ── Actions ── */}
          <div className="glass-card">
            <div className="px-6 py-4 border-b border-white/10">
              <h3 className="font-semibold text-white">Actions</h3>
            </div>
            <div className="p-6">
              <div className="flex flex-wrap gap-4">
                <Link
                  href={`/survey/${survey.id}/wizard`}
                  className="btn-primary flex items-center gap-2 px-6 py-3 text-base"
                >
                  <ClipboardList className="w-5 h-5" />
                  {isComplete ? 'Continue Survey' : 'Start Survey'}
                </Link>

                {isComplete && (
                  <>
                    <Link
                      href={`/survey/${survey.id}/costing`}
                      className="btn-secondary flex items-center gap-2 px-6 py-3 text-base"
                    >
                      <Calculator className="w-5 h-5" />
                      View Costing
                    </Link>
                    <Link
                      href={`/survey/${survey.id}/report`}
                      className="btn-secondary flex items-center gap-2 px-6 py-3 text-base"
                    >
                      <FileText className="w-5 h-5" />
                      {reportStatus ? 'View Report' : 'Generate Report'}
                    </Link>
                    <Link
                      href={`/survey/${survey.id}/installer-info`}
                      className="btn-secondary flex items-center gap-2 px-6 py-3 text-base"
                    >
                      <HardHat className="w-5 h-5" />
                      Installer Info
                    </Link>
                    <Link
                      href={`/survey/${survey.id}/handover`}
                      className="btn-secondary flex items-center gap-2 px-6 py-3 text-base border-indigo-500/30 text-indigo-300 hover:bg-indigo-500/10"
                    >
                      <PackageCheck className="w-5 h-5" />
                      Handover Pack
                    </Link>
                    {/* Operative outputs — internal costs, admin/office only (review pt 15) */}
                    {(role === 'admin' || role === 'office') && (
                      <Link
                        href={`/survey/${survey.id}/operations`}
                        className="btn-secondary flex items-center gap-2 px-6 py-3 text-base border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/10"
                      >
                        <HardHat className="w-5 h-5" />
                        Operations
                      </Link>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </Layout>
    </ProtectedRoute>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div>
      {label && <p className="text-sm text-white/50">{label}</p>}
      <p className="font-medium text-white">{value}</p>
    </div>
  )
}
