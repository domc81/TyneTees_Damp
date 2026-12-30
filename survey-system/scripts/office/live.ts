/**
 * Live office-flow harness (S7). ZZTEST jobs only; every row it changes is put back.
 *   npx tsx scripts/office/live.ts documents   submits 0039 and 0040: two model-written reports
 *   npx tsx scripts/office/live.ts today       stages every rule and compares with SQL
 *   npx tsx scripts/office/live.ts chasers     toggle off: eligible, nothing sent
 *   npx tsx scripts/office/live.ts send        sends 0040 once, to the sink
 */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import * as fs from 'node:fs'
import { createServerClient } from '@supabase/ssr'
import { API, MANIFEST, must, request, serviceClient, signIn } from '../mobile/env'

const SINK = 'delivered@resend.dev'
const db = serviceClient()
const read = (f: string) => fs.readFileSync(`/home/dominic/.credentials/${f}`, 'utf8')
const cred = (f: string, k: string) => read(f).match(new RegExp(`^(?:export\\s+)?${k}=["']?([^"'\\n]+)`, 'm'))![1].trim()

export function sql(q: string): string {
  return execFileSync(
    'docker',
    ['exec', '-i', 'supabase-db-y04kk0wwoswogw0oowcs04gw', 'psql', '-U', 'supabase_admin', '-d', 'postgres', '-v', 'ON_ERROR_STOP=1', '-AtF', '|'],
    { input: q, encoding: 'utf8' }
  ).trim()
}

/** Browser-style cookies for a UX account. */
export async function cookieFor(who: 'OFFICE' | 'SURVEYOR') {
  const jar = new Map<string, string>()
  const c = createServerClient(cred('.ttdp-supabase-credentials', 'TTDP_SUPABASE_URL'), cred('.ttdp-supabase-credentials', 'TTDP_SUPABASE_ANON_KEY'), {
    cookies: {
      getAll: () => Array.from(jar, ([name, value]) => ({ name, value })),
      setAll: (all: { name: string; value: string }[]) => all.forEach(({ name, value }) => jar.set(name, value)),
    },
  })
  const { error } = await c.auth.signInWithPassword({
    email: cred('.ux-audit-credentials', `UX_TTDP_${who}_EMAIL`),
    password: cred('.ux-audit-credentials', `UX_TTDP_${who}_PASSWORD`),
  })
  if (error) throw new Error(`${who} sign-in: ${error.message}`)
  return Array.from(jar, ([n, v]) => `${n}=${encodeURIComponent(v)}`).join('; ')
}

async function call(method: string, path: string, cookie: string | null, body?: unknown) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: { ...(cookie ? { cookie } : {}), ...(body === undefined ? {} : { 'Content-Type': 'application/json' }) },
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: 'manual',
  })
  const text = await res.text()
  let json: any = null
  try { json = JSON.parse(text) } catch {}
  return { status: res.status, body: json, text }
}

/** The scheduled task's own command, inside the app container: the secret never leaves it. */
function cron(query = '') {
  const c = execFileSync('sh', ['-c', "docker ps --format '{{.Names}}' | grep es4ws4gosc4g84gkosk4c008 | head -1"], { encoding: 'utf8' }).trim()
  const cmd = `wget -q -O- --header="Authorization: Bearer \${CRON_SECRET}" --post-data="" "http://0.0.0.0:3000/api/cron/quote-chasers${query}"`
  return JSON.parse(execFileSync('docker', ['exec', c, 'sh', '-c', cmd], { encoding: 'utf8' }))
}

interface Job { survey: string; enquiry: string }
const JOBS: Record<string, Job> = Object.fromEntries(
  sql(`select s.project_number, s.id, s.enquiry_id from surveys s join customers c on c.id=s.customer_id
       where s.project_number between 'TT-2026-0037' and 'TT-2026-0043' and c.email='${SINK}'`)
    .split('\n').map((l) => l.split('|')).map(([n, survey, enquiry]) => [n.slice(-4), { survey, enquiry }])
)
assert.equal(Object.keys(JOBS).length, 7, 'all seven ZZTEST jobs send to the sink')
assert.ok(fs.readFileSync(MANIFEST, 'utf8').includes(JOBS['0040'].survey))

const mails = () => Number(sql('select count(*) from communication_log'))
const badMails = () => Number(sql(`select count(*) from communication_log where created_at >= '2026-12-29T20:02:39Z' and channel='email' and recipient_email is distinct from '${SINK}'`))
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

const results: boolean[] = []
async function step(name: string, fn: () => Promise<string | void>) {
  try {
    const note = await fn()
    results.push(true)
    console.log(`PASS  ${name}${note ? `  [${note}]` : ''}`)
  } catch (e) {
    results.push(false)
    console.log(`FAIL  ${name}\n      ${String((e as Error).message).slice(0, 900)}`)
  }
}

async function documents(office: string, surveyor: string) {
  const token = await signIn('SURVEYOR')
  const state = (s: string) =>
    sql(`select (select count(*) from quotations where survey_id='${s}'), (select count(*) from quotations where survey_id='${s}' and status='draft' and sent_at is null),
      (select count(*) from survey_reports where survey_id='${s}'), (select count(*) from survey_reports where survey_id='${s}' and status='generated' and published_at is null and publish_token is null and sent_at is null),
      (select status from survey_documents where survey_id='${s}')`)
  const settled = async (s: string) => {
    for (let i = 0; i < 60; i++) {
      if (/ready|failed/.test(state(s))) return state(s)
      await wait(5000)
    }
    return state(s)
  }

  await step('no access without an office session', async () => {
    const s = JOBS['0040']
    const paths: [string, string, unknown?][] = [
      ['GET', '/api/today'], ['POST', '/api/today/state', {}], ['GET', `/api/jobs/${s.enquiry}/review`],
      ['PATCH', `/api/jobs/${s.enquiry}/price`, {}], ['POST', `/api/jobs/${s.enquiry}/update-quote`, {}],
      ['POST', `/api/jobs/${s.enquiry}/approve-report`, {}], ['POST', `/api/jobs/${s.enquiry}/remind`, {}],
      ['POST', `/api/surveys/${s.survey}/documents`, { manual: true }], ['POST', `/api/quotations/${s.survey}/extend`, {}],
    ]
    for (const [m, p, b] of paths) {
      assert.equal((await call(m, p, null, b)).status, 401, `${p} signed out`)
      if (p !== '/api/today') assert.equal((await call(m, p, surveyor, b)).status, 403, `${p} surveyor`)
    }
    assert.equal((await call('POST', '/api/cron/quote-chasers', office)).status, 401)
  })

  for (const n of ['0039', '0040']) {
    const { survey, enquiry } = JOBS[n]
    await step(`${n}: first submit, twice at once, then again: one draft, one unpublished report`, async () => {
      assert.equal(state(survey), '0|0|0|0|', 'starts with nothing')
      const before = mails()
      must(await db.from('surveys').update({ survey_completed: false, status: 'draft' }).eq('id', survey))
      must(await db.from('enquiries').update({ status: 'booked' }).eq('id', enquiry))
      const submit = () => request('POST', `surveys/${survey}/submit`, {}, {}, token)
      const both = await Promise.all([submit(), submit()])
      assert.deepEqual(both.map((r) => r.status), [200, 200])
      await submit()
      assert.equal(await settled(survey), '1|1|1|1|ready')
      await submit()
      assert.equal((await call('POST', `/api/surveys/${survey}/documents`, surveyor)).status, 202)
      await wait(4000)
      assert.equal(state(survey), '1|1|1|1|ready')
      assert.equal(mails(), before, 'nothing emailed')
      return sql(`select total_incl_vat, deposit_amount, jsonb_array_length((select to_jsonb(sections) from survey_reports r where r.survey_id=q.survey_id)) from quotations q where survey_id='${survey}'`)
    })
  }

  await step('0040: five starts at once from no quotation make one', async () => {
    const { survey } = JOBS['0040']
    const total = sql(`select total_incl_vat from quotations where survey_id='${survey}'`)
    must(await db.from('survey_documents').delete().eq('survey_id', survey))
    must(await db.from('quotations').delete().eq('survey_id', survey))
    await Promise.all(Array.from({ length: 5 }, () => call('POST', `/api/surveys/${survey}/documents`, office, { manual: true })))
    assert.equal(await settled(survey), '1|1|1|1|ready')
    assert.equal(sql(`select total_incl_vat from quotations where survey_id='${survey}'`), total)
  })

  await step('0038: a survey with nothing to price fails in plain words and shows on Today', async () => {
    const { survey, enquiry } = JOBS['0038']
    must(await db.from('surveys').update({ survey_completed: true }).eq('id', survey))
    must(await db.from('enquiries').update({ status: 'survey_complete' }).eq('id', enquiry))
    try {
      const r = await call('POST', `/api/surveys/${survey}/documents`, office, { manual: true })
      assert.equal(r.body.status, 'failed')
      assert.equal(state(survey), '0|0|0|0|failed')
      const task = (await call('GET', '/api/today', office)).body.tasks.find((t: any) => t.enquiry_id === enquiry)
      assert.deepEqual([task.key, task.tone, task.documents], ['review_send', 'attention', 'failed'])
      const review = (await call('GET', `/api/jobs/${enquiry}/review`, office)).body
      assert.ok(review.issues.some((i: any) => i.severity === 'block'))
      return task.reason
    } finally {
      must(await db.from('survey_documents').delete().eq('survey_id', survey))
      must(await db.from('surveys').update({ survey_completed: false }).eq('id', survey))
      must(await db.from('enquiries').update({ status: 'booked' }).eq('id', enquiry))
    }
  })
}

/** The rules table again, in SQL, over every job in the database. London calendar days throughout. */
const EXPECTED = `
with n as (select now() as ts, (now() at time zone 'Europe/London')::date as today),
j as (
  select e.id, e.status, coalesce(e.status_changed_at, e.created_at) as since, e.status_changed_at, e.won_at, s.id as survey_id
  from enquiries e left join lateral (select id from surveys where enquiry_id = e.id order by coalesce(survey_completed,false) desc, created_at desc limit 1) s on true),
k as (select j.*, q.status qs, q.sent_at, q.first_viewed_at, q.valid_until, q.accepted_at, q.declined_at, q.responded_at,
   (select min(b.booking_date) from survey_bookings b join surveys s2 on s2.id=b.survey_id where s2.enquiry_id=j.id and b.status not in ('cancelled','completed','no_show')) bdate,
   (select max(p.created_at) from payments p join survey_bookings b on b.id=p.booking_id join surveys s2 on s2.id=b.survey_id where s2.enquiry_id=j.id and p.payment_type='survey_fee' and p.status='pending') fee_at
  from j left join lateral (select * from quotations where survey_id=j.survey_id order by version desc limit 1) q on true),
d as (select k.*, (qs in ('sent','viewed') and accepted_at is null and declined_at is null and responded_at is null) as open,
   n.today, n.ts, (since at time zone 'Europe/London') as l from k, n),
t as (select id, status_changed_at, ts, case
  when status='awaiting_payment' and (bdate - today <= 3 or today - (fee_at at time zone 'Europe/London')::date > 3) then 'fee'
  when status='sent' and open and valid_until between today and today + 5 then 'expiring'
  when status='survey_complete' then 'review_send'
  when status='sent' and open and today - (first_viewed_at at time zone 'Europe/London')::date >= 5 then 'chase_viewed'
  when status='sent' and open and first_viewed_at is null and today - (sent_at at time zone 'Europe/London')::date >= 3 then 'chase_unviewed'
  when status='won' and today - (coalesce(won_at, since) at time zone 'Europe/London')::date >= 1 then 'handover'
  when status='new' and ts > (case extract(isodow from l) when 5 then l + interval '3 days' when 6 then date_trunc('day', l) + interval '3 days' when 7 then date_trunc('day', l) + interval '2 days' else l + interval '1 day' end) at time zone 'Europe/London' then 'book'
  end as key from d)
select t.id, t.key from t left join job_task_state x on x.enquiry_id=t.id and x.task_key=t.key
where t.key is not null and not coalesce(x.snoozed_until > t.ts, false) and not coalesce(x.dismissed_at > t.status_changed_at, false) order by 1`

async function today(office: string, surveyor: string) {
  const day = (n: number) => `(now() - interval '${n} days')`
  // Replica role: this session only skips the trigger that stamps status_changed_at.
  const stage = (n: string, set: string) => sql(`set session_replication_role=replica; update enquiries set ${set} where id='${JOBS[n].enquiry}'`)
  const quote = (n: string, status: string, sent: number, viewed: number | null, validDays: number, extra = '') =>
    sql(`delete from quotations where survey_id='${JOBS[n].survey}' and terms='ZZTEST-STAGED';
      insert into quotations (survey_id, version, status, subtotal_mandatory, subtotal_optional, subtotal_combined, pso_total, vat_rate, vat_amount, total_incl_vat, deposit_percentage, deposit_amount, validity_days, terms)
      values ('${JOBS[n].survey}', 90, '${status}', 100,0,100,0,0.2,20,120,0.3,36,30,'ZZTEST-STAGED');
      update quotations set sent_at=${day(sent)}, first_viewed_at=${viewed === null ? 'null' : day(viewed)}, valid_until=(now() at time zone 'Europe/London')::date + ${validDays} ${extra} where survey_id='${JOBS[n].survey}' and version=90;`)
  const fee = (n: string, age: number) =>
    sql(`delete from payments where reference_note='ZZTEST-STAGED' and booking_id in (select id from survey_bookings where survey_id='${JOBS[n].survey}');
      insert into payments (booking_id, payment_type, amount, reference_note, created_at) select id,'survey_fee',150,'ZZTEST-STAGED',${day(age)} from survey_bookings where survey_id='${JOBS[n].survey}'`)
  const book = (n: string, plus: number) => sql(`update survey_bookings set booking_date=(now() at time zone 'Europe/London')::date + ${plus} where survey_id='${JOBS[n].survey}'`)

  const ids = Object.values(JOBS).map((j) => `'${j.enquiry}'`).join(',')
  const sids = Object.values(JOBS).map((j) => `'${j.survey}'`).join(',')
  const lit = (v: string) => (v ? `'${v}'` : 'null')
  const enqWas = sql(`select id,status,status_changed_at,won_at from enquiries where id in (${ids})`).split('\n').map((l) => l.split('|'))
  const bookWas = sql(`select id,booking_date from survey_bookings where survey_id in (${sids})`).split('\n').map((l) => l.split('|'))

  const compare = async (want: Record<string, string | null>) => {
    const expected = Object.fromEntries(sql(EXPECTED).split('\n').filter(Boolean).map((l) => l.split('|')))
    const r = await call('GET', '/api/today', office)
    assert.equal(r.status, 200)
    const got = Object.fromEntries(r.body.tasks.map((t: any) => [t.enquiry_id, t.key]))
    assert.equal(r.body.tasks.length, Object.keys(got).length, 'one task a job')
    assert.deepEqual(got, expected)
    for (const [n, key] of Object.entries(want)) assert.equal(got[JOBS[n].enquiry] ?? null, key, `${n} should be ${key}`)
    return `${Object.keys(got).length} tasks agree with SQL`
  }

  try {
    await step('every rule met', async () => {
      stage('0037', `status='new', status_changed_at=${day(5)}`)
      stage('0038', `status='awaiting_payment'`); book('0038', 3); fee('0038', 0)
      stage('0039', `status='sent'`); quote('0039', 'sent', 3, null, 27)
      stage('0040', `status='survey_complete'`)
      stage('0041', `status='sent'`); quote('0041', 'viewed', 8, 5, 22)
      stage('0042', `status='sent'`); quote('0042', 'viewed', 25, 20, 5)
      stage('0043', `status='won', status_changed_at=${day(1)}, won_at=${day(1)}`)
      return compare({ '0037': 'book', '0038': 'fee', '0039': 'chase_unviewed', '0040': 'review_send', '0041': 'chase_viewed', '0042': 'expiring', '0043': 'handover' })
    })
    await step('each one just short of its rule: none', async () => {
      stage('0037', `status='new', status_changed_at=now()`)
      book('0038', 4); fee('0038', 3)
      quote('0039', 'sent', 2, null, 28)
      stage('0040', `status='on_hold'`)
      quote('0041', 'viewed', 8, 4, 22)
      quote('0042', 'viewed', 27, 3, 6)
      stage('0043', `status='won', status_changed_at=now(), won_at=now()`)
      return compare({ '0037': null, '0038': null, '0039': null, '0040': null, '0041': null, '0042': null, '0043': null })
    })
    await step('an old unpaid fee, and answered quotes', async () => {
      fee('0038', 4)
      quote('0039', 'declined', 9, 8, 2, ', declined_at=now(), responded_at=now()')
      quote('0041', 'accepted', 9, 8, 2, ', accepted_at=now(), responded_at=now()')
      return compare({ '0038': 'fee', '0039': null, '0041': null })
    })
    await step('snooze hides until its time, then it returns; not needed hides; undo restores', async () => {
      quote('0039', 'sent', 4, null, 26)
      const e = JOBS['0039'].enquiry
      const set = (b: object) => call('POST', '/api/today/state', office, { enquiry_id: e, task_key: 'chase_unviewed', ...b })
      const r = await set({ action: 'snooze', until: 'tomorrow' })
      assert.equal(r.status, 200)
      assert.equal(sql(`select to_char(snoozed_until at time zone 'Europe/London','HH24:MI'), (snoozed_until at time zone 'Europe/London')::date - (now() at time zone 'Europe/London')::date from job_task_state where enquiry_id='${e}'`), '07:00|1')
      await compare({ '0039': null })
      sql(`update job_task_state set snoozed_until = now() - interval '1 second' where enquiry_id='${e}'`)
      await compare({ '0039': 'chase_unviewed' })
      await set({ action: 'dismiss' }); await compare({ '0039': null })
      await set({ action: 'restore' }); await compare({ '0039': 'chase_unviewed' })
      assert.equal((await set({ action: 'snooze' })).status, 400)
    })
    await step('extend moves the date only, and a declined quote cannot be extended', async () => {
      quote('0042', 'viewed', 25, 20, 5)
      const q = sql(`select id from quotations where survey_id='${JOBS['0042'].survey}' and version=90`)
      const r = await call('POST', `/api/quotations/${q}/extend`, office)
      assert.equal(r.status, 200)
      assert.equal(sql(`select valid_until - (now() at time zone 'Europe/London')::date, total_incl_vat, status from quotations where id='${q}'`), '30|120.00|viewed')
      sql(`update quotations set status='declined', declined_at=now(), responded_at=now() where id='${q}'`)
      assert.equal((await call('POST', `/api/quotations/${q}/extend`, office)).status, 409)
    })
    await step('surveyor sees only their own survey today', async () => {
      stage('0037', `status='booked'`); book('0037', 0); stage('0038', `status='booked'`); book('0038', 1)
      const r = await call('GET', '/api/today', surveyor)
      const want = sql(`select e.id from survey_bookings b join surveys s on s.id=b.survey_id join enquiries e on e.id=s.enquiry_id where b.surveyor_id='1b2fc04f-8401-438f-9090-bfdddb226ded' and b.booking_date=(now() at time zone 'Europe/London')::date and b.status not in ('cancelled','completed','no_show') and e.status in ('new','awaiting_payment','booked','survey_complete','sent','won') order by 1`).split('\n').filter(Boolean)
      assert.ok(want.includes(JOBS['0037'].enquiry) && !want.includes(JOBS['0038'].enquiry))
      assert.deepEqual(r.body.tasks.map((t: any) => t.enquiry_id).sort(), want)
      assert.ok(r.body.tasks.every((t: any) => t.key === 'survey_today' && t.money === null))
    })
    await step('control: a wrong expectation is caught', async () => {
      await assert.rejects(compare({ '0037': 'handover' }))
    })
  } finally {
    sql(`delete from payments where reference_note='ZZTEST-STAGED'; delete from quotations where terms='ZZTEST-STAGED'; delete from job_task_state where enquiry_id in (${ids});
      set session_replication_role=replica;
      ${enqWas.map(([id, st, ch, won]) => `update enquiries set status='${st}', status_changed_at=${lit(ch)}, won_at=${lit(won)} where id='${id}';`).join('')}
      ${bookWas.map(([id, d]) => `update survey_bookings set booking_date='${d}' where id='${id}';`).join('')}`)
  }
}

const toggle = () => sql(`select value from platform_settings where key='quote_chaser_enabled'`)
/** Written separately from the route: who could be chased on day 3 to 10, whatever the toggle says. */
export const ELIGIBLE = `select q.id, c.email, s.project_number from quotations q join surveys s on s.id=q.survey_id join enquiries e on e.id=s.enquiry_id join customers c on c.id=s.customer_id, (select (now() at time zone 'Europe/London')::date d) t
  where q.status in ('sent','viewed') and q.sent_at is not null and q.accepted_at is null and q.declined_at is null and q.responded_at is null and q.valid_until >= t.d and e.status='sent'
  and t.d - (q.sent_at at time zone 'Europe/London')::date between 3 and 10
  and not exists (select 1 from quotations n where n.survey_id=q.survey_id and n.version>q.version) order by 1`

async function chasers(office: string) {
  const { survey, enquiry } = JOBS['0040']
  const age = (n: number) => sql(`update quotations set sent_at = now() - interval '${n} days' where survey_id='${survey}'`)
  const q = sql(`select id from quotations where survey_id='${survey}'`)
  await step('toggle off: an eligible quote, nothing sent', async () => {
    assert.equal(toggle(), 'false')
    age(3)
    assert.equal(sql(ELIGIBLE), `${q}|${SINK}|TT-2026-0040`, 'the only eligible quote in the database is ours')
    const before = mails()
    const r = cron()
    assert.deepEqual(r, { enabled: false, dry_run: false, eligible: [{ quotation_id: q, step: 3 }], sent: 0, failed: 0 })
    assert.equal(mails(), before)
  })
  if (process.argv.includes('--live-toggle')) {
    await step('toggle on for the sink only: one email, then none, then off again', async () => {
      assert.equal(sql(ELIGIBLE), `${q}|${SINK}|TT-2026-0040`)
      const before = mails()
      try {
        sql(`update platform_settings set value='true' where key='quote_chaser_enabled'`)
        assert.equal(cron(`?quotation_id=${q}`).sent, 1)
        assert.deepEqual(cron(`?quotation_id=${q}`), { enabled: true, dry_run: false, eligible: [], sent: 0, failed: 0 })
      } finally {
        sql(`update platform_settings set value='false' where key='quote_chaser_enabled'`)
      }
      assert.equal(toggle(), 'false')
      assert.equal(mails(), before + 1)
      assert.equal(sql(`select recipient_email, template_name, status from communication_log order by created_at desc limit 1`), `${SINK}|quote_reminder|sent`)
      assert.equal((await call('POST', `/api/jobs/${enquiry}/remind`, office)).status, 409, 'and no second one by hand today')
      assert.equal(mails(), before + 1)
    })
  }
  await step('a declined quote is never eligible', async () => {
    sql(`delete from quote_reminders where quotation_id='${q}'`)
    assert.equal(cron('?dry_run=1').eligible.length, 1) // control
    const was = sql(`select status from quotations where id='${q}'`)
    sql(`update quotations set status='declined', declined_at=now(), responded_at=now() where id='${q}'`)
    assert.deepEqual(cron('?dry_run=1').eligible, [])
    assert.equal((await call('POST', `/api/jobs/${enquiry}/remind`, office)).status, 409)
    sql(`update quotations set status='${was}', declined_at=null, responded_at=null where id='${q}'`)
    assert.equal(cron('?dry_run=1').eligible.length, 1)
    age(0)
    assert.deepEqual(cron('?dry_run=1').eligible, [])
  })
}

async function send(office: string) {
  const { survey, enquiry } = JOBS['0040']
  await step('review: matches the stored draft and has nothing blocking', async () => {
    const page = await call('GET', `/jobs/${enquiry}/review`, office)
    assert.equal(page.status, 200)
    const r = (await call('GET', `/api/jobs/${enquiry}/review`, office)).body
    assert.deepEqual(r.issues.filter((i: any) => i.severity === 'block'), [])
    assert.equal(r.quotation.total.toFixed(2), sql(`select total_incl_vat from quotations where survey_id='${survey}'`))
    assert.equal(r.price.total.toFixed(2), r.quotation.total.toFixed(2))
    return `£${r.quotation.total.toFixed(2)}, ${r.issues.length} warnings`
  })
  await step('adjusting a section moves the price and the draft together, and back', async () => {
    const start = (await call('GET', `/api/jobs/${enquiry}/review`, office)).body
    const s = start.price.sections[0]
    const patch = (adjustment_pct: number) => call('PATCH', `/api/jobs/${enquiry}/price`, office, { section_key: s.section_key, survey_type: s.survey_type, adjustment_pct })
    const up = await patch(s.adjustment_pct + 10)
    assert.equal(up.status, 200)
    const raw = s.total / (1 + s.adjustment_pct / 100)
    assert.ok(Math.abs(up.body.quotation.total - (start.quotation.total + raw * 0.1 * 1.2)) < 0.02)
    assert.equal(sql(`select total_incl_vat, (select count(*) from quotations where survey_id='${survey}') from quotations where survey_id='${survey}'`), `${up.body.quotation.total.toFixed(2)}|1`)
    assert.equal((await patch(51)).status, 400)
    assert.equal((await patch(s.adjustment_pct)).body.quotation.total.toFixed(2), start.quotation.total.toFixed(2))
  })
  await step('send: one email to the sink, job moves to sent, a second press is refused', async () => {
    const before = mails()
    assert.equal(sql(`select status, publish_token is null from survey_reports where survey_id='${survey}'`), 'generated|t')
    assert.equal((await call('POST', `/api/jobs/${enquiry}/approve-report`, office, {})).status, 200)
    assert.equal(sql(`select status, publish_token is not null, reviewed_by is not null, finalised_at is not null, published_at is not null from survey_reports where survey_id='${survey}'`), 'published|t|t|t|t')
    assert.equal(mails(), before, 'approving sends nothing')
    const press = () => call('POST', `/api/surveys/${survey}/approve-and-send`, office, {})
    const both = await Promise.all([press(), press()])
    assert.deepEqual(both.map((r) => r.status).sort(), [200, 409])
    assert.equal((await press()).status, 409)
    assert.equal(mails(), before + 1)
    assert.equal(sql(`select recipient_email, status from communication_log order by created_at desc limit 1`), `${SINK}|sent`)
    assert.equal(sql(`select e.status, q.status from enquiries e, quotations q where e.id='${enquiry}' and q.survey_id='${survey}'`), 'sent|sent')
    const after = (await call('GET', `/api/jobs/${enquiry}/review`, office)).body
    assert.equal(after.sent.to, SINK)
    assert.equal((await call('PATCH', `/api/jobs/${enquiry}/price`, office, { section_key: 'x', survey_type: 'condensation', adjustment_pct: 0 })).status, 409)
  })
  await step('the customer report and quote open, with no measurements', async () => {
    const [id, token] = sql(`select r.id, r.publish_token from survey_reports r where r.survey_id='${survey}'`).split('|')
    const preview = await call('GET', `/report/${id}?preview=1`, office)
    assert.equal(preview.status, 200)
    const visible = (h: string) => h.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/g, ' ').replace(/<[^>]+>/g, ' ')
    const leak = /\d(?:[\d.,]*)\s?(?:m²|m2|sq\.? ?m|m³|m3|square met|linear met|cubic met|lm\b)/i
    assert.match('about 12.5 m² of wall', leak) // control
    assert.doesNotMatch(visible(preview.text), leak)
    assert.equal((await call('GET', `/report/${id}?token=${token}`, null)).status, 200)
    assert.match(visible((await call('GET', `/report/${id}?token=wrong`, null)).text), /not|expired|invalid/i)
    assert.ok(visible(preview.text).length > 3000)
  })
}

async function main() {
  const [office, surveyor] = [await cookieFor('OFFICE'), await cookieFor('SURVEYOR')]
  const want = process.argv[2]
  if (want === 'documents') await documents(office, surveyor)
  else if (want === 'today') await today(office, surveyor)
  else if (want === 'chasers') await chasers(office)
  else if (want === 'send') await send(office)
  else throw new Error('Say documents, today, chasers or send')
  await step('comms: every email since the run began went to the sink; chasers off', async () => {
    assert.equal(badMails(), 0)
    assert.equal(toggle(), 'false')
    return `${sql(`select count(*) from communication_log where created_at >= '2026-12-29T20:02:39Z'`)} rows`
  })
  console.log(`${results.filter(Boolean).length}/${results.length} passed`)
  process.exit(results.every(Boolean) ? 0 : 1)
}
main().catch((e) => { console.error(e); process.exit(1) })
