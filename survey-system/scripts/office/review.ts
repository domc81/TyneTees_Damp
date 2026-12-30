/**
 * Review & send issue builder. Pure: no database, no email.   npx tsx scripts/office/review.ts
 */
import assert from 'node:assert/strict'
import { buildReviewIssues, type IssueInput } from '../../src/lib/job-review-rules'

const clean: IssueInput = {
  enquiry_id: 'e', survey_id: 's', survey_completed: true, phone_survey: false, email: 'delivered@resend.dev',
  documents: { status: 'ready', error: null },
  quotation: { status: 'draft', sent_at: null, responded_at: null, total: 4812.6 },
  live_total: 4812.6004, price_error: null,
  report: { status: 'generated', sent: false }, report_stale: false,
  completeness: [], room_names: { r1: 'Lounge' },
}
const q = clean.quotation!
const ids = (patch: Partial<IssueInput>) =>
  buildReviewIssues({ ...clean, ...patch }).map((i) => `${i.severity}:${i.id}:${i.action?.kind ?? '-'}`)

assert.deepEqual(ids({}), [])
assert.deepEqual(ids({ email: null }), ['block:no_email:link'])
assert.deepEqual(ids({ survey_completed: false }), ['block:not_submitted:link'])
assert.deepEqual(ids({ survey_id: null }), ['block:not_submitted:link'])
assert.deepEqual(ids({ documents: { status: 'missing', error: null }, quotation: null, report: null }), ['block:documents_missing:prepare'])
const failed = buildReviewIssues({ ...clean, documents: { status: 'failed', error: 'No prices.' } })
assert.equal(failed[0].message, 'No prices.')
assert.deepEqual(ids({ documents: { status: 'running', error: null } }), ['block:documents_running:-'])
assert.deepEqual(ids({ live_total: 4812.61 }), ['block:price_changed:update_quote'])
assert.deepEqual(ids({ quotation: { ...q, status: 'sent', sent_at: '2026-01-01' }, live_total: 1 }), [])
assert.deepEqual(ids({ price_error: 'Prices could not be loaded. Try again.', live_total: null }), ['block:price_error:-'])
assert.deepEqual(ids({ quotation: { ...q, status: 'accepted' } }), ['block:quote_answered:link'])
assert.deepEqual(ids({ quotation: { ...q, responded_at: '2026-01-01' } }), ['block:quote_answered:link'])
assert.deepEqual(ids({ quotation: { ...q, status: 'superseded' } }), ['block:quote_replaced:link'])
assert.deepEqual(ids({ report: { status: 'draft', sent: false } }), ['block:report_unfinished:link'])
assert.deepEqual(ids({ report_stale: true }), ['warn:report_stale:rebuild_report'])
assert.deepEqual(ids({ report_stale: true, report: { status: 'published', sent: true } }), [])

const incomplete = (patch: Partial<IssueInput> = {}) =>
  buildReviewIssues({
    ...clean,
    completeness: [
      'no_rear_elevation', 'no_sketch_plan', 'no_photos_r1', 'no_urgency_r1_damp', 'no_urgency_r1_timber',
      'no_proposal_items', 'no_limitations',
    ].map((id) => ({ id, message: id, severity: 'warning' as const })),
    ...patch,
  })
const warnings = incomplete()
assert.equal(warnings.length, 1)
assert.equal(warnings[0].message, 'Worth adding before you send')
assert.equal(warnings[0].action, undefined)
const wizard = '/survey/s/wizard'
assert.deepEqual(warnings[0].groups, [
  { place: 'Outside', items: ['rear photo'], href: wizard },
  { place: 'Lounge', items: ['photos', 'urgency'], href: wizard },
  { place: 'Survey', items: ['proposal items', 'access limitations'], href: wizard },
  { place: 'Report', items: ['sketch plan'], href: '/survey/s/report' },
])
// A phone survey is read-only on the web: only the report editor is linked
assert.deepEqual(incomplete({ phone_survey: true })[0].groups!.map((g) => g.href), [null, null, null, '/survey/s/report'])

assert.equal(buildReviewIssues({ ...clean, email: null })[0].action?.href, '/enquiries?highlight=e')
assert.equal(buildReviewIssues({ ...clean, survey_completed: false })[0].action?.href, '/jobs/e')
console.log('PASS each blocking and warning case, and nothing when clean')

assert.throws(() => assert.deepEqual(ids({ email: null }), []))
console.log('PASS control: a wrong expectation fails')
