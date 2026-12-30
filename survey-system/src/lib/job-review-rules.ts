// What stops, or should be checked before, sending a job's quote and report. No I/O.

import type { ValidationWarning } from './report-validation'

export type DocumentsStatus = 'ready' | 'running' | 'failed' | 'missing'

export interface ReviewIssue {
  id: string
  severity: 'block' | 'warn'
  message: string
  action?: { label: string; kind: 'link' | 'prepare' | 'update_quote' | 'rebuild_report'; href?: string }
}

export interface IssueInput {
  enquiry_id: string
  survey_id: string | null
  survey_completed: boolean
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

const MISSING: Record<string, string> = {
  no_front_elevation: 'front photo',
  no_rear_elevation: 'rear photo',
  no_sketch_plan: 'sketch plan',
  external_not_completed: 'external inspection',
  external_no_urgency: 'urgency for the outside',
  no_rooms_with_issues: 'a room with a problem recorded',
  no_proposal_items: 'proposal items',
  no_limitations: 'access limitations',
}

function missingLabel(id: string, rooms: Record<string, string>): string | null {
  if (MISSING[id]) return MISSING[id]
  const room = /^no_(photos|urgency)_([^_]+)/.exec(id)
  if (!room) return null
  return `${room[1] === 'photos' ? 'photos' : 'urgency'} for ${rooms[room[2]] || 'a room'}`
}

export function buildReviewIssues(input: IssueInput): ReviewIssue[] {
  const issues: ReviewIssue[] = []
  const block = (id: string, message: string, action?: ReviewIssue['action']) =>
    issues.push({ id, severity: 'block', message, action })
  const openJob = { label: 'Open job', kind: 'link' as const, href: `/enquiries?highlight=${input.enquiry_id}` }
  const survey = input.survey_id ? `/survey/${input.survey_id}` : null

  if (!input.email) block('no_email', 'There is no email address for this customer.', openJob)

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

  if (input.report) {
    const missing = Array.from(new Set(input.completeness.flatMap((w) => missingLabel(w.id, input.room_names) ?? [])))
    if (missing.length > 0) {
      issues.push({
        id: 'incomplete',
        severity: 'warn',
        message: `Missing: ${missing.slice(0, 4).join(', ')}${missing.length > 4 ? ` and ${missing.length - 4} more` : ''}`,
        action: { label: 'Edit report', kind: 'link', href: `${survey}/report` },
      })
    }
  }

  return issues
}
