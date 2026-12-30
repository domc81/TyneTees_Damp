/**
 * Older work on Today and "Mark as sent". No database, no email, no live route.
 *   npx tsx scripts/office/backlog.ts
 */
import assert from 'node:assert/strict'
import React from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { OlderSection } from '../../src/components/today/OlderSection'
import { londonInstant } from '../../src/lib/london-date'
import type { TodayTask } from '../../src/lib/today'
import {
  alreadySent, canMarkSent, describeTask, taskAge, type TaskKey, type TaskQuotation,
} from '../../src/lib/today-rules'

// tsx compiles the component with the classic JSX transform
;(globalThis as { React?: unknown }).React = React

let checks = 0
const is = (actual: unknown, expected: unknown, label: string) => {
  assert.deepStrictEqual(actual, expected, label)
  checks++
}

const NOW = new Date('2026-06-10T11:00:00Z')
const at = (date: string, time = '12:00:00') => londonInstant(date, time).toISOString()
const quote = (over: Partial<TaskQuotation> = {}): TaskQuotation => ({
  status: 'sent', sent_at: at('2026-03-03'), first_viewed_at: null, valid_until: '2026-07-09',
  accepted_at: null, declined_at: null, responded_at: null, ...over,
})
const age = (key: TaskKey, since: string, quotation: TaskQuotation | null = null) =>
  taskAge({ key, since, quotation }, NOW)

// 11 May to 10 June is 30 days
is(age('book', at('2026-05-11', '00:00:00')), 'fresh', '30 days')
is(age('book', at('2026-05-10', '23:59:59')), 'older', '31 days')
for (const key of ['review_send', 'chase_viewed', 'chase_unviewed', 'handover', 'book'] as TaskKey[]) {
  is(age(key, at('2026-01-01')), 'older', key)
}
for (const key of ['fee', 'expiring', 'survey_today'] as TaskKey[]) is(age(key, at('2026-01-01')), 'fresh', key)
is(age('review_send', at('2026-06-09'), quote()), 'older', 'already sent is older at any age')
is(age('review_send', at('2026-06-09'), quote({ sent_at: null, status: 'draft' })), 'fresh', 'unsent draft')

is(alreadySent('review_send', quote()), 'open', 'open')
is(alreadySent('review_send', quote({ status: 'viewed' })), 'open', 'viewed is open')
is(alreadySent('review_send', quote({ status: 'accepted' })), 'accepted', 'accepted')
is(alreadySent('review_send', quote({ declined_at: at('2026-03-04') })), 'declined', 'declined')
is(alreadySent('review_send', quote({ status: 'expired' })), null, 'closed without an answer')
is(alreadySent('review_send', quote({ sent_at: null })), null, 'never sent')
is(alreadySent('review_send', null), null, 'no quote')
is(alreadySent('chase_unviewed', quote()), null, 'only review_send')

const said = (over: Partial<TaskQuotation>) =>
  describeTask(
    'review_send',
    {
      view: 'office', status: 'survey_complete', created_at: at('2026-03-01'), status_changed_at: at('2026-03-01'),
      won_at: null, quotation: quote(over), booking: null, fee_created_at: null, own_booking_today: false,
    },
    { documents: 'ready', documents_error: null },
    NOW
  ).reason
is(said({ status: 'accepted', accepted_at: at('2026-03-03') }), 'Customer said yes on 3 March.', 'yes')
is(said({ status: 'declined', declined_at: at('2026-03-04') }), 'Customer said no on 4 March.', 'no')
is(said({}), 'Quote already sent on 3 March.', 'open reason')

// the route's decision
const job = { status: 'survey_complete' }
const refused = (j: typeof job | null, q: TaskQuotation | null) => {
  const result = canMarkSent(j, q)
  return result.ok ? null : result.reason
}
is(canMarkSent(job, quote()), { ok: true }, 'allowed')
is(canMarkSent(job, quote({ status: 'viewed' })), { ok: true }, 'viewed allowed')
is(refused(null, quote()), 'This job could not be found.', 'missing')
is(refused({ status: 'sent' }, quote()), 'It has already moved on.', 'second press')
is(refused(job, null), 'It has no quote.', 'no quote')
is(refused(job, quote({ sent_at: null })), 'Its quote has not been sent.', 'unsent')
is(refused(job, quote({ status: 'accepted' })), 'The customer has already said yes.', 'accepted')
is(refused(job, quote({ declined_at: at('2026-03-04') })), 'The customer has already said no.', 'declined')
for (const over of [{ status: 'expired' }, { status: 'superseded' }, { status: 'draft' }, { responded_at: at('2026-03-04') }]) {
  is(refused(job, quote(over)), 'Its quote is no longer open.', 'closed')
}

// the older section
const task = (id: string, over: Partial<TodayTask> = {}): TodayTask => ({
  key: 'review_send', enquiry_id: id, survey_id: 's', job_number: `J-${id}`, customer: `Customer ${id}`,
  address: '', phone: null, reason: 'Reason.', tone: 'normal', money: null, since: at('2026-03-01'),
  quotation_id: 'q', payment_id: null, booking: null, documents: null, can_remind: false,
  older: true, already_sent: null, ...over,
})
const tasks = [
  task('open1', { already_sent: 'open' }), task('open2', { already_sent: 'open' }),
  task('yes', { already_sent: 'accepted' }), task('chase', { key: 'book' }),
]
const noop = () => {}
const render = (initiallyOpen: boolean) =>
  renderToStaticMarkup(
    React.createElement(OlderSection, {
      tasks, hidden: {}, busy: null, marking: false, initiallyOpen,
      onMarkSent: async () => {}, onAction: noop, onSnooze: noop, onDismiss: noop,
    })
  )
const closed = render(false)
is(closed.includes('aria-expanded="false"'), true, 'folded by default')
is(closed.includes('Customer open1'), false, 'folded shows no rows')
is(closed.includes('Includes 2 quotes already sent.'), true, 'folded says what is inside')
const open = render(true)
is(open.includes('Mark all 2 as sent'), true, 'button counts only unanswered ones')
is(
  ['Quotes already sent', 'Customer has answered', 'Other older jobs'].map((t) => open.includes(t)),
  [true, true, true], 'three lists'
)
is(open.includes('href="/jobs/yes"'), true, 'answered opens the job')
is(open.includes('href="/jobs/open1/review"'), false, 'sent ones are not reviewed again')
is(open.includes('href="/enquiries?book=chase"'), true, 'book survey link')

// control: a wrong expectation must be caught
assert.throws(() => is(age('book', at('2026-05-10')), 'fresh', 'control'), assert.AssertionError)
assert.throws(() => is(canMarkSent(job, quote({ status: 'accepted' })), { ok: true }, 'control'), assert.AssertionError)

console.log(`PASS ${checks} checks; 2 control expectations failed as they should`)
