/**
 * Today rules and quote reminder windows. No database, no email.
 *   npx tsx scripts/office/today.ts
 */
import assert from 'node:assert/strict'
import { londonDate, londonInstant } from '../../src/lib/london-date'
import {
  findCandidates, parseChaserDays, reminderStep, type ReminderSubject,
} from '../../src/lib/quote-reminder-rules'
import {
  bookingDeadline, describeTask, isHidden, latestQuotation, matchTask, pickSurvey, snoozeUntil,
  sortTasks, type TaskJob, type TaskQuotation,
} from '../../src/lib/today-rules'

let checks = 0
const is = (actual: unknown, expected: unknown, label: string) => {
  assert.deepStrictEqual(actual, expected, label)
  checks++
}

// Wednesday 10 June 2026, 12:00 BST
const NOW = new Date('2026-06-10T11:00:00Z')
const at = (date: string, time = '12:00:00') => londonInstant(date, time).toISOString()

const quote = (over: Partial<TaskQuotation> = {}): TaskQuotation => ({
  status: 'sent', sent_at: at('2026-06-09'), first_viewed_at: null, valid_until: '2026-07-09',
  accepted_at: null, declined_at: null, responded_at: null, ...over,
})
const job = (over: Partial<TaskJob> = {}): TaskJob => ({
  view: 'office', status: 'booked', created_at: at('2026-06-01'), status_changed_at: at('2026-06-01'),
  won_at: null, quotation: null, booking: null, fee_created_at: null, own_booking_today: false, ...over,
})
const match = (over: Partial<TaskJob>, now = NOW) => matchTask(job(over), now)
const booking = (date: string) => ({ date, start_time: '10:00:00' })

// fee
const fee = { status: 'awaiting_payment' }
is(match({ ...fee, booking: booking('2026-06-13') }), 'fee', 'survey in 3 days')
is(match({ ...fee, booking: booking('2026-06-14') }), null, 'survey in 4 days')
is(match({ ...fee, fee_created_at: at('2026-06-06', '23:59:59') }), 'fee', 'fee 4 days old')
is(match({ ...fee, fee_created_at: at('2026-06-07', '00:00:00') }), null, 'fee 3 days old')

// expiring
const sent = (q: Partial<TaskQuotation>, now = NOW) => match({ status: 'sent', quotation: quote(q) }, now)
is(sent({ valid_until: '2026-06-10' }), 'expiring', 'runs out today')
is(sent({ valid_until: '2026-06-15' }), 'expiring', 'runs out in 5 days')
is(sent({ valid_until: '2026-06-16' }), null, 'runs out in 6 days')
is(sent({ valid_until: '2026-06-09' }), null, 'ran out yesterday, sent yesterday')

// chase
is(sent({ first_viewed_at: at('2026-06-05'), status: 'viewed' }), 'chase_viewed', 'viewed 5 days ago')
is(sent({ first_viewed_at: at('2026-06-06'), sent_at: at('2026-06-01'), status: 'viewed' }), null, 'viewed 4 days ago')
is(sent({ sent_at: at('2026-06-07') }), 'chase_unviewed', 'sent 3 days ago')
is(sent({ sent_at: at('2026-06-08', '00:00:00') }), null, 'sent 2 days ago')
for (const answered of [
  { status: 'accepted' }, { status: 'declined' }, { accepted_at: at('2026-06-09') },
  { declined_at: at('2026-06-09') }, { responded_at: at('2026-06-09') },
]) {
  is(sent({ sent_at: at('2026-06-01'), valid_until: '2026-06-11', ...answered }), null, 'answered')
}

// review_send, handover, statuses with no task
is(match({ status: 'survey_complete' }), 'review_send', 'survey complete')
const won = (won_at: string) => match({ status: 'won', won_at })
is(won(at('2026-06-09', '23:59:00')), 'handover', 'won yesterday')
is(won(at('2026-06-10', '00:00:00')), null, 'won today')
is(match({ status: 'won', status_changed_at: at('2026-06-09') }), 'handover', 'won_at missing')
for (const status of ['booked', 'on_hold', 'lost', 'closed']) is(match({ status }), null, status)

// book: working days
const fresh = (since: string, now: string) =>
  matchTask(job({ status: 'new', status_changed_at: since }), new Date(now))
is(fresh(at('2026-06-09'), at('2026-06-10', '11:59:59')), null, 'Tuesday, before Wednesday noon')
is(fresh(at('2026-06-09'), at('2026-06-10', '12:00:01')), 'book', 'Tuesday, after Wednesday noon')
is(fresh(at('2026-06-12'), at('2026-06-15', '11:59:59')), null, 'Friday, before Monday noon')
is(fresh(at('2026-06-12'), at('2026-06-15', '12:00:01')), 'book', 'Friday, after Monday noon')
for (const day of ['2026-06-13', '2026-06-14']) {
  is(fresh(at(day), at('2026-06-15', '23:59:59')), null, 'weekend, Monday night')
  is(fresh(at(day), at('2026-06-16', '00:00:01')), 'book', 'weekend, Tuesday')
}
is(
  matchTask(job({ status: 'new', status_changed_at: null, created_at: at('2026-06-08') }), NOW),
  'book', 'falls back to created_at'
)

// BST / GMT edges
is(londonDate('2026-06-09T23:00:00Z'), '2026-06-10', 'BST midnight')
is(londonDate('2026-06-09T22:59:59Z'), '2026-06-09', 'just before BST midnight')
is(londonDate('2026-01-09T23:59:59Z'), '2026-01-09', 'just before GMT midnight')
is(londonDate('2026-01-10T00:00:00Z'), '2026-01-10', 'GMT midnight')
is(won('2026-06-09T22:59:59Z'), 'handover', 'won just before BST midnight')
is(won('2026-06-09T23:00:00Z'), null, 'won just after BST midnight')
// Friday 27 March noon GMT: the deadline is Monday noon BST
is(bookingDeadline('2026-03-27T12:00:00Z').toISOString(), '2026-03-30T11:00:00.000Z', 'spring forward')
is(bookingDeadline('2026-10-23T11:00:00Z').toISOString(), '2026-10-26T12:00:00.000Z', 'fall back')

// survey_today
const surveyor = { view: 'surveyor' as const, own_booking_today: true }
is(match(surveyor), 'survey_today', 'own booking today')
is(match({ ...surveyor, own_booking_today: false, status: 'survey_complete' }), null, 'surveyor sees nothing else')
is(match({ ...surveyor, status: 'on_hold' }), null, 'surveyor, on hold')
is(match({ own_booking_today: true }), null, 'office never gets survey_today')

// priority
is(
  match({ status: 'sent', quotation: quote({ valid_until: '2026-06-12', first_viewed_at: at('2026-06-01') }) }),
  'expiring', 'expiring beats chase'
)

// hidden
const changed = at('2026-06-05')
const hidden = (snoozed_until: string | null, dismissed_at: string | null) =>
  isHidden({ snoozed_until, dismissed_at }, changed, NOW)
is(hidden(new Date(NOW.getTime() + 1000).toISOString(), null), true, 'snoozed')
is(hidden(NOW.toISOString(), null), false, 'snooze over')
is(hidden(null, at('2026-06-06')), true, 'dismissed after status change')
is(hidden(null, at('2026-06-04')), false, 'status changed after dismissal')
is(isHidden(undefined, changed, NOW), false, 'no state')

// snooze targets
const snooze = (c: Parameters<typeof snoozeUntil>[0], now: string) => snoozeUntil(c, new Date(now)).toISOString()
is(snooze('tomorrow', '2026-06-10T11:00:00Z'), '2026-06-11T06:00:00.000Z', 'tomorrow BST')
is(snooze('tomorrow', '2026-03-28T12:00:00Z'), '2026-03-29T06:00:00.000Z', 'clocks go forward')
is(snooze('tomorrow', '2026-10-24T12:00:00Z'), '2026-10-25T07:00:00.000Z', 'clocks go back')
is(snooze('three_days', '2026-06-10T11:00:00Z'), '2026-06-13T06:00:00.000Z', 'three days')
is(snooze('next_week', '2026-06-10T11:00:00Z'), '2026-06-15T06:00:00.000Z', 'next Monday from Wednesday')
is(snooze('next_week', '2026-06-15T11:00:00Z'), '2026-06-22T06:00:00.000Z', 'next Monday from Monday')
is(snooze('next_week', '2026-06-14T11:00:00Z'), '2026-06-15T06:00:00.000Z', 'next Monday from Sunday')

// survey and quotation choice
const s = (id: string, survey_completed: boolean, created_at: string) => ({ id, survey_completed, created_at })
is(pickSurvey([s('a', true, '2026-01-01'), s('b', false, '2026-02-01')])?.id, 'a', 'completed preferred')
is(pickSurvey([s('a', false, '2026-01-01'), s('b', false, '2026-02-01')])?.id, 'b', 'else most recent')
is(latestQuotation([{ version: 2 }, { version: 3 }, { version: 1 }])?.version, 3, 'highest version')

// reasons and order
const reason = (key: Parameters<typeof describeTask>[0], over: Partial<TaskJob>, error: string | null = null) =>
  describeTask(key, job(over), { documents: error ? 'failed' : 'ready', documents_error: error }, NOW).reason
is(reason('book', { status_changed_at: at('2026-06-08') }), 'New enquiry, waiting since Monday.', 'book')
is(reason('fee', { booking: booking('2026-06-12') }), 'Survey is on Friday and the fee is not paid.', 'fee')
is(reason('review_send', { status_changed_at: at('2026-06-09') }), 'Surveyed yesterday. Quote and report are ready to check.', 'ready')
is(reason('review_send', {}, 'No rate for skirting.'), 'No rate for skirting.', 'failed')
is(reason('review_send', { quotation: quote({ sent_at: at('2026-03-12') }) }), 'Quote already sent on 12 March.', 'sent already')
is(reason('expiring', { quotation: quote({ valid_until: '2026-06-11' }) }), 'Quote runs out tomorrow.', 'expiring')
is(reason('handover', { won_at: at('2025-06-03') }), 'Won on 3 June 2025. Handover pack not done.', 'year')
const task = (key: 'book' | 'fee', tone: 'normal' | 'attention', since: string) => ({ key, tone, since })
is(
  sortTasks([
    task('book', 'normal', '2026-06-01'), task('fee', 'normal', '2026-06-01'),
    task('fee', 'normal', '2026-06-02'), task('book', 'attention', '2026-05-01'),
  ]).map((t) => `${t.key} ${t.tone} ${t.since}`),
  ['book attention 2026-05-01', 'fee normal 2026-06-02', 'fee normal 2026-06-01', 'book normal 2026-06-01'],
  'sort'
)

// reminder windows
const steps = [3, 7]
is(
  [2, 3, 6, 7, 10, 11, 200].map((d) => reminderStep(d, steps)),
  [null, 3, 3, 7, 7, null, null],
  'windows'
)
is(reminderStep(5, [3, 5]), 5, 'next step cuts the window short')
is(parseChaserDays([7, 3]), [3, 7], 'sorted')
for (const bad of [undefined, 'x', [], [0], [1.5], ['3']]) is(parseChaserDays(bad), null, 'bad days')

const subject = (over: Partial<ReminderSubject> = {}, q: Partial<TaskQuotation> = {}): ReminderSubject => ({
  quotation: { id: 'q1', ...quote({ sent_at: at('2026-06-07'), ...q }) },
  enquiry_status: 'sent', email: 'someone@example.invalid', reminders: [], ...over,
})
const found = (x: ReminderSubject) => findCandidates([x], steps, NOW)
const row = (reminder_key: string, sent_at: string | null, created_at = sent_at!) => ({ reminder_key, sent_at, created_at })
is(found(subject()), [{ quotation_id: 'q1', step: 3 }], 'eligible')
is(found(subject({}, { sent_at: at('2026-06-08') })), [], 'day 2')
is(found(subject({}, { sent_at: at('2025-11-22') })), [], 'old quote')
is(found(subject({ enquiry_status: 'won' })), [], 'enquiry moved on')
is(found(subject({ email: null })), [], 'no email')
is(found(subject({}, { status: 'draft' })), [], 'draft')
is(found(subject({}, { sent_at: null })), [], 'never sent')
is(found(subject({}, { responded_at: at('2026-06-09') })), [], 'answered')
is(found(subject({}, { valid_until: '2026-06-09' })), [], 'run out')
is(found(subject({}, { valid_until: '2026-06-10' })).length, 1, 'last valid day')
is(found(subject({ reminders: [row('auto:3', at('2026-06-09'))] })), [], 'step already claimed')
is(found(subject({ reminders: [row('manual:2026-06-10', at('2026-06-10', '00:00:00'))] })), [], 'sent today')
is(found(subject({ reminders: [row('manual:2026-06-10', null, at('2026-06-10'))] })), [], 'in flight today')
is(found(subject({ reminders: [row('manual:2026-06-09', at('2026-06-09', '23:59:59'))] })).length, 1, 'sent yesterday')

// control: a wrong expectation must be caught
assert.throws(() => is(reminderStep(2, steps), 3, 'control'), assert.AssertionError)
assert.throws(() => is(match({ ...fee, booking: booking('2026-06-14') }), 'fee', 'control'), assert.AssertionError)

console.log(`PASS ${checks} checks; 2 control expectations failed as they should`)
