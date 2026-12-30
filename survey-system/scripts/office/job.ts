/**
 * Job page rules and the rendered page for every stage. No database, no email.
 *   npx tsx scripts/office/job.ts
 */
import assert from 'node:assert/strict'
import * as React from 'react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { JobView } from '../../src/components/job/JobView'
import {
  buildRail, jobActions, jobHeadline, jobSentence, type JobPageData, type JobPayment, type JobQuotation,
} from '../../src/lib/job-page-rules'

// The components compile to React.createElement outside Next
;(globalThis as any).React = React

const NOW = new Date('2026-06-10T11:00:00Z')
const AT = '2026-06-01T10:00:00Z'

export const quote = (over: Partial<JobQuotation> = {}): JobQuotation => ({
  id: 'q1', number: 'Q-1', version: 1, status: 'sent', total: 4812.6, deposit: 1443.78,
  valid_until: '2026-07-01', sent_at: AT, first_viewed_at: null,
  accepted_at: null, declined_at: null, responded_at: null, ...over,
})
export const payment = (type: JobPayment['type'], over: Partial<JobPayment> = {}): JobPayment => ({
  id: `p-${type}`, type, amount: type === 'deposit' ? 1443.78 : 90, status: 'pending',
  method: null, paid_at: null, created_at: AT, ...over,
})

type Patch = Partial<Omit<JobPageData, 'job'>> & { job?: Partial<JobPageData['job']> }

export function fixture(status: string, patch: Patch = {}): JobPageData {
  return {
    survey: { id: 's1', number: 'TT-1', completed: true },
    other_surveys: [],
    booking: { date: '2026-06-12', start_time: '10:00:00', status: 'scheduled', surveyor: 'Sam' },
    quotation: null,
    earlier_quotations: [],
    report: null,
    payments: [],
    history: [{ id: 'h1', title: 'Status changed from new to booked', created_at: AT, who: null }],
    reminder: { allowed: false, reminded_today: false },
    ...patch,
    job: {
      enquiry_id: 'e1', job_number: 'TT-1', status, customer: 'A Customer', address: '1 Test Street',
      phone: '0191 000 0000', email: 'delivered@resend.dev', problem: null, notes: null, source: null,
      created_at: AT, status_changed_at: AT, won_at: null, hold_reason: null, hold_note: null,
      loss_reason: null, ...patch.job,
    },
  }
}

const noSurvey: Patch = { survey: null, booking: null }
const sent = { quotation: quote() }
const accepted = { quotation: quote({ status: 'accepted', accepted_at: AT }) }

/** name, data, primary label, current rail label */
export const CASES: [string, JobPageData, string, string][] = [
  ['new', fixture('new', noSurvey), 'Book survey', 'New'],
  ['fee due', fixture('awaiting_payment', { payments: [payment('survey_fee')] }), 'Mark fee paid', 'Awaiting payment'],
  ['fee missing', fixture('awaiting_payment'), 'Open job details', 'Awaiting payment'],
  ['booked', fixture('booked'), 'Open survey', 'Booked'],
  ['booked, no survey', fixture('booked', noSurvey), 'Book survey', 'Booked'],
  ['surveyed', fixture('survey_complete'), 'Review and send', 'Surveyed'],
  ['surveyed, accepted, deposit due', fixture('survey_complete', { ...accepted, payments: [payment('deposit')] }), 'Mark deposit paid', 'Surveyed'],
  ['surveyed, accepted', fixture('survey_complete', accepted), 'Update stage', 'Surveyed'],
  ['surveyed, no survey', fixture('survey_complete', noSurvey), 'Open job details', 'Surveyed'],
  ['sent, can remind', fixture('sent', { ...sent, reminder: { allowed: true, reminded_today: false } }), 'Send reminder', 'Sent'],
  ['sent, reminded', fixture('sent', { ...sent, reminder: { allowed: false, reminded_today: true } }), 'Call customer', 'Sent'],
  ['sent, no phone', fixture('sent', { ...sent, job: { phone: null } }), 'Open job details', 'Sent'],
  ['sent, declined', fixture('sent', { quotation: quote({ status: 'declined', declined_at: AT }) }), 'Update stage', 'Sent'],
  ['sent, accepted', fixture('sent', { ...accepted, payments: [payment('deposit')] }), 'Mark deposit paid', 'Sent'],
  ['won', fixture('won', { ...accepted, job: { won_at: AT } }), 'Open handover', 'Won'],
  ['won, no survey', fixture('won', noSurvey), 'Open job details', 'Won'],
  ['handed over', fixture('closed'), 'View handover pack', 'Handed over'],
  ['on hold', fixture('on_hold', { job: { hold_reason: 'Waiting for a supplier' } }), 'Take off hold', 'On hold'],
  ['lost', fixture('lost', { job: { loss_reason: 'Price' } }), 'Reopen job', 'Lost'],
  ['old: contacted', fixture('contacted', noSurvey), 'Book survey', 'New'],
  ['old: handed_over', fixture('handed_over'), 'View handover pack', 'Handed over'],
  ['unknown', fixture('mystery', noSurvey), 'Open job details', 'Old stage'],
]

const currentLabel = (data: JobPageData) => {
  const rail = buildRail(data)
  return rail.marker ?? rail.steps.filter((s) => s.state === 'current').map((s) => s.label).join()
}
const count = (html: string, pattern: RegExp) => (html.match(pattern) ?? []).length
const render = (data: JobPageData) =>
  renderToStaticMarkup(createElement(JobView, { data, now: NOW, busy: false, onAction: () => {} }))

for (const [name, data, primary, rail] of CASES) {
  assert.equal(jobActions(data).primary.label, primary, `${name}: action`)
  assert.equal(currentLabel(data), rail, `${name}: rail`)
  assert.ok(jobSentence(data, NOW).endsWith('.'), `${name}: sentence`)

  const html = render(data)
  assert.equal(count(html, /aria-current="step"/g), 1, `${name}: one current stage`)
  assert.ok(html.includes(`aria-current="step" data-status="${data.job.status}"`), `${name}: data-status`)
  assert.equal(count(html, /btn-primary/g), 1, `${name}: one primary`)
  assert.equal(count(html, /data-testid="job-primary"/g), 1, `${name}: primary marked`)
  assert.ok(!/£0(?![.\d,])/.test(html), `${name}: no zero money`)
}
console.log(`PASS ${CASES.length} stages: one action, one current stage, one primary button`)

const states = (data: JobPageData) => buildRail(data).steps.map((s) => s.state[0]).join('')
assert.equal(states(fixture('survey_complete')), 'ppcfff')
assert.equal(states(fixture('lost', noSurvey)), 'pfffff')
assert.equal(states(fixture('on_hold', sent)), 'ppppff')
assert.equal(states(fixture('lost', { job: { won_at: AT } })), 'pppppf')
console.log('PASS rail fill, on and off the six steps')

assert.equal(jobActions(fixture('won', { payments: [payment('deposit')] })).secondary?.label, 'Mark deposit paid')
assert.equal(jobActions(fixture('won')).secondary, null)
assert.equal(jobSentence(fixture('booked'), NOW), 'Survey is on Friday 12 June at 10:00 with Sam.')
assert.equal(jobSentence(fixture('sent', sent), NOW), 'Quote sent on 1 June. Not opened yet.')
assert.equal(jobSentence(fixture('lost', { job: { loss_reason: 'Price.' } }), NOW), 'Lost. Price.')
assert.equal(jobHeadline(fixture('sent', sent))?.value, '£4,812.60')
assert.equal(jobHeadline(fixture('booked'))?.value, '12 June')
assert.equal(jobHeadline(fixture('new', { ...noSurvey, payments: [payment('survey_fee')] }))?.value, '£90')
assert.equal(jobHeadline(fixture('new', noSurvey)), null)
assert.equal(jobHeadline(fixture('new', { ...noSurvey, quotation: quote({ total: 0 }) })), null)
console.log('PASS sentences, headline figure and deposit link')

assert.throws(() => assert.equal(jobActions(fixture('new', noSurvey)).primary.label, 'Open survey'))
assert.throws(() => assert.equal(count(render(fixture('booked')), /btn-primary/g), 2))
console.log('PASS control: a wrong expectation fails')
