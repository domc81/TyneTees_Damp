// What stops, or should be checked before, sending a job's quote and report. No I/O.

import type { ValidationWarning } from './report-validation'

export type DocumentsStatus = 'ready' | 'running' | 'failed' | 'missing'

export interface ReviewIssue {
  id: string
  severity: 'block' | 'warn'
  message: string
  action?: { label: string; kind: 'link' | 'prepare' | 'update_quote' | 'rebuild_report'; href?: string }
  /** What is missing, grouped by where it is filled in; href is null when the web cannot edit it */
  groups?: MissingGroup[]
  note?: string
}

export interface MissingGroup {
  place: string
  items: string[]
  href: string | null
}

export interface IssueInput {
  enquiry_id: string
  survey_id: string | null
  survey_completed: boolean
  /** Taken in the phone app, so the web wizard only reads it */
  phone_survey: boolean
  email: string | null
  documents: { status: DocumentsStatus; error: string | null }
  quotation: null | { status: string; sent_at: string | null; responded_at: string | null; total: number }
  /** Live price inc. VAT; null when it was not worked out */
  live_total: number | null
  price_error: string | null
  report: null | { status: string; sent: boolean }
  report_stale: boolean
  completeness: ValidationWarning[]
  room_names: Record<string, string>
}

// Everything except the sketch plan is recorded in the survey, not the report editor.
const MISSING: Record<string, { place: 'Outside' | 'Survey' | 'Report'; item: string }> = {
  no_front_elevation: { place: 'Outside', item: 'front photo' },
  no_rear_elevation: { place: 'Outside', item: 'rear photo' },
  external_not_completed: { place: 'Outside', item: 'inspection' },
  external_no_urgency: { place: 'Outside', item: 'urgency' },
  no_rooms_with_issues: { place: 'Survey', item: 'a room with a problem' },
  no_proposal_items: { place: 'Survey', item: 'proposal items' },
  no_limitations: { place: 'Survey', item: 'access limitations' },
  no_sketch_plan: { place: 'Report', item: 'sketch plan' },
}

function missingGroups(input: IssueInput): MissingGroup[] {
  const survey = `/survey/${input.survey_id}`
  const wizard = input.phone_survey ? null : `${survey}/wizard`
  const places = new Map<string, MissingGroup>()
  const add = (key: string, place: string, item: string, href: string | null) => {
    const group = places.get(key) ?? { place, items: [], href }
    if (!group.items.includes(item)) group.items.push(item)
    places.set(key, group)
  }

  for (const { id } of input.completeness) {
    const fixed = MISSING[id]
    if (fixed) {
      add(fixed.place, fixed.place, fixed.item, fixed.place === 'Report' ? `${survey}/report` : wizard)
      continue
    }
    const room = /^no_(photos|urgency)_([^_]+)/.exec(id)
    if (room) add(room[2], input.room_names[room[2]] || 'A room', room[1], wizard)
  }

  const order = (key: string) => (key === 'Outside' ? 0 : key === 'Survey' ? 2 : key === 'Report' ? 3 : 1)
  return Array.from(places).sort((a, b) => order(a[0]) - order(b[0])).map(([, group]) => group)
}

export function buildReviewIssues(input: IssueInput): ReviewIssue[] {
  const issues: ReviewIssue[] = []
  const block = (id: string, message: string, action?: ReviewIssue['action']) =>
    issues.push({ id, severity: 'block', message, action })
  const openJob = { label: 'Open job', kind: 'link' as const, href: `/jobs/${input.enquiry_id}` }
  const survey = input.survey_id ? `/survey/${input.survey_id}` : null

  if (!input.email) {
    // The email is edited in the job drawer, not on the job page
    block('no_email', 'There is no email address for this customer.', {
      label: 'Add email address',
      kind: 'link',
      href: `/enquiries?highlight=${input.enquiry_id}`,
    })
  }

  if (!input.survey_id || !input.survey_completed) {
    block('not_submitted', 'The survey has not been submitted yet.', openJob)
    return issues
  }

  const { status, error } = input.documents
  if (status === 'running') {
    block('documents_running', 'The quote and report are still being prepared.')
  } else if (status !== 'ready') {
    block(
      `documents_${status}`,
      error || 'The quote and report have not been prepared yet.',
      { label: 'Prepare quote and report', kind: 'prepare' }
    )
  }

  const q = input.quotation
  if (q) {
    if (q.status === 'accepted' || q.status === 'declined' || q.responded_at) {
      block('quote_answered', 'The customer has already answered this quote.', openJob)
    } else if (q.status === 'superseded' || q.status === 'expired') {
      block(
        'quote_replaced',
        q.status === 'expired' ? 'This quote has run out.' : 'This quote has been replaced by another one.',
        { label: 'Full costing', kind: 'link', href: `${survey}/costing` }
      )
    } else if (q.status === 'draft' && !q.sent_at) {
      if (input.price_error) block('price_error', input.price_error)
      // Stored totals are rounded to the penny, live ones are not
      else if (input.live_total !== null && Math.abs(q.total - input.live_total) >= 0.0099) {
        block('price_changed', 'The price has changed since this quote was made.', {
          label: 'Update quote',
          kind: 'update_quote',
        })
      }
    }
  }

  if (status === 'ready' && input.report?.status === 'draft') {
    block('report_unfinished', 'The report is not finished yet.', {
      label: 'Edit report',
      kind: 'link',
      href: `${survey}/report`,
    })
  }

  if (input.report && input.report_stale && !input.report.sent) {
    issues.push({
      id: 'report_stale',
      severity: 'warn',
      message: 'The survey has changed since this report was written.',
      action: { label: 'Rebuild report', kind: 'rebuild_report' },
    })
  }

  const groups = input.report ? missingGroups(input) : []
  if (groups.length > 0) {
    issues.push({
      id: 'incomplete',
      severity: 'warn',
      message: 'Worth adding before you send',
      groups,
      note: input.phone_survey && groups.some((g) => !g.href) ? 'Survey details are added in the phone app.' : undefined,
    })
  }

  return issues
}
