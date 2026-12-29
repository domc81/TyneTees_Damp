/**
 * Live proof of /api/mobile/* against the ZZTEST jobs only.
 *   npx tsx scripts/mobile/live.ts           full run (resets the job first)
 *   npx tsx scripts/mobile/live.ts --reset   only put the job back to "booked, nothing captured"
 * Expected values are computed here or read by service-role SQL, never taken from
 * the API's own answer. Each comparison helper is shown to fail on a wrong input.
 */
import assert from 'node:assert/strict'
import { createHash, randomUUID } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import * as fs from 'fs'
import * as os from 'os'
import * as path from 'path'
import { setSupabaseOverride } from '../../src/lib/supabase-client'
import { applyDefaultSectionAdjustments, summarizeCosting } from '../../src/lib/costing-summary'
import { loadPricingConfig } from '../../src/lib/pricing-data'
import { listJobs } from '../../src/lib/mobile-surveys'
import { generateReport } from '../../src/lib/report-generator'
import { generateCostingFromSurvey } from '../../src/lib/survey-mapping'
import { applyDerivations, toLegacy, type CaptureRoom, type CaptureV2, type WorkItemState } from '../../src/lib/survey-core'
import { API, MANIFEST, serviceClient, signIn, UX_SURVEYOR } from './env'

const ids = JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
const MINE: string = ids.mine.survey_id
const OTHER: string = ids.other.survey_id
const ENQUIRY: string = ids.mine.enquiry_id
const db = serviceClient()
setSupabaseOverride(db as any)

const JPEG = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDABsSFBcUERsXFhceHBsgKEIrKCUlKFE6PTBCYFVlZF9VXVtqeJmBanGQc1tdhbWGkJ6jq62rZ4C8ybqmx5moq6T/2wBDARweHigjKE4rK06kbl1upKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKSkpKT/wAARCAAwAEADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwCtRRRWJqFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQAUUUUAFFFFABRRRQB//Z', 'base64')
const json = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const same = (a: unknown, b: unknown) => assert.deepEqual(json(a), json(b))
const must = <T>(r: { data: T; error: any }): T => {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

let token = ''
async function call(method: string, url: string, body?: unknown, headers: Record<string, string> = {}, auth: string | null = token) {
  const form = body instanceof FormData
  const res = await fetch(`${API}/api/mobile/${url}`, {
    method,
    headers: {
      ...(auth ? { Authorization: `Bearer ${auth}` } : {}),
      ...(body && !form ? { 'Content-Type': 'application/json' } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : form ? (body as FormData) : typeof body === 'string' ? body : JSON.stringify(body),
  })
  const text = await res.text()
  let parsed: any = null
  try {
    parsed = JSON.parse(text)
  } catch {}
  return { status: res.status, body: parsed }
}

const survey = async (id = MINE) => must(await db.from('surveys').select('*').eq('id', id).single()) as any
const rooms = async (id = MINE) =>
  must(await db.from('survey_rooms').select('*').eq('survey_id', id).order('display_order')) as any[]
const notes = async () =>
  must(await db.from('notifications').select('id,user_id').eq('survey_id', MINE).eq('type', 'survey_completed')) as any[]

// --- the capture under test ---------------------------------------------------
const on = (values: WorkItemState['values'], wall_ids?: string[]): WorkItemState => ({
  on: true,
  ...(wall_ids ? { wall_ids } : {}),
  values,
  source: Object.fromEntries(Object.keys(values).map((k) => [k, 'surveyor' as const])),
})
function room(id: string, name: string, l: number, w: number, work: (w: string[]) => CaptureRoom['work']): CaptureRoom {
  const wallIds = [1, 2, 3, 4].map((n) => `${id}-w${n}`)
  return {
    id,
    name,
    floor_level: 'ground',
    shape: { length_m: l, width_m: w, height_m: 2.4 },
    walls: wallIds.map((wid, i) => ({
      id: wid,
      label: ['Front', 'Right', 'Rear', 'Left'][i],
      length_m: i % 2 ? w : l,
      affected: i < 2 ? ['damp'] : [],
      has_wallpaper: i === 0,
      radiators: i === 0 ? 1 : 0,
      sockets: 1,
      readings: i < 2 ? [{ height_m: 0.3, value: 28 }, { height_m: 1, value: 19 }] : [],
    })),
    issues: ['damp'],
    findings: { damp: { damp_type: 'rising', urgency: 'amber' } },
    work: work(wallIds),
    notes: 'ZZTEST tide mark to the front wall',
  }
}
const R1 = randomUUID()
const R2 = randomUUID()
const capture = (): CaptureV2 => ({
  version: 2,
  site: {
    inspection_date: '2026-12-29',
    weather: 'dry',
    temperature_c: 8,
    property_type: 'terraced',
    construction_type: 'solid_brick',
    approx_build_year: '1920s',
  },
  external: { building_defects_found: false, building_defects: [], wall_tie_concern: false, cracking_concern: false } as any,
  rooms: [
    room(R1, 'Lounge', 4.2, 3.6, (w) => ({
      'damp.membrane': on({ membrane_height: '1.2m' }, [w[0], w[1]]),
      'damp.dpc': on({ dpc_type: 'traditional', dpc_wall_thickness_m: 0.33 }, [w[0], w[1]]),
    })),
    room(R2, 'Dining room', 3.5, 3, (w) => ({ 'damp.tanking': on({ tanking_area: 8.4 }, [w[0], w[1]]) })),
  ],
  property_works: {},
  proposal_items: [],
  limitations: ['ZZTEST limitation'],
  travel: { distance_from_office: 12, num_men_travelling: 2 },
})
const derived = (c: CaptureV2) => applyDerivations(c).capture
const legacy = (c: CaptureV2) => toLegacy(derived(c))

function photo(id: string, step: string, category: string, extra: Record<string, string> = {}, file: Buffer = JPEG) {
  const f = new FormData()
  f.set('file', new Blob([new Uint8Array(file)], { type: 'image/jpeg' }), 'p.jpg')
  for (const [k, v] of Object.entries({ id, step, category, description: 'ZZTEST photo', ...extra })) f.set(k, v)
  return f
}
const hash = (b: Buffer) => createHash('sha256').update(b).digest('hex')
const differ = (a: Buffer, b: Buffer) => assert.notEqual(hash(a), hash(b), 'the two files are identical')
/** Bytes after the end-of-image marker: still the same JPEG, a different file. */
const ANNOTATED = Buffer.concat([JPEG, Buffer.from('ZZTEST annotated')])
const stored = async (p: string) => Buffer.from(await must(await db.storage.from('survey-photos').download(p))!.arrayBuffer())

async function listFiles(bucket: string, folder: string): Promise<string[]> {
  return (must(await db.storage.from(bucket).list(folder, { limit: 100 })) ?? []).map((f) => `${folder}/${f.name}`)
}

async function reset() {
  const photos: string[] = []
  for (const s of ['site_details', 'external_inspection', 'room_inspection']) photos.push(...(await listFiles('survey-photos', `${MINE}/${s}`)))
  if (photos.length) must(await db.storage.from('survey-photos').remove(photos))
  const plans = await listFiles('company-assets', `survey-plans/${MINE}`)
  if (plans.length) must(await db.storage.from('company-assets').remove(plans))
  for (const t of ['survey_reports', 'survey_rooms', 'notifications']) must(await db.from(t).delete().eq('survey_id', MINE))
  must(
    await db
      .from('surveys')
      .update({ survey_data: {}, capture_data: null, capture_source: null, plan_svg_path: null, survey_completed: false, status: 'draft', survey_tags: [] })
      .eq('id', MINE)
  )
  must(await db.from('enquiries').update({ status: 'booked' }).eq('id', ENQUIRY))
}

// --- costing, two ways ---------------------------------------------------------
async function costFromDb(): Promise<number> {
  const s = await survey()
  const meta: any = {}
  for (const r of must(await db.from('costing_sections').select('section_key, is_optional, default_adjustment_pct')) as any[])
    meta[r.section_key] = { optional: !!r.is_optional, pct: Number(r.default_adjustment_pct ?? 0) }
  const results = await generateCostingFromSurvey(MINE, s.survey_data, (await rooms()) as any)
  applyDefaultSectionAdjustments(results, meta)
  return summarizeCosting(results, meta, await loadPricingConfig(), s.survey_data.additional_works ?? {}).totals.total_inc_vat
}
function costFromRunEngine(c: CaptureV2): number {
  const l = legacy(c)
  const id = `zztest-${process.pid}`
  const file = path.join(os.tmpdir(), `${id}.json`)
  const scenarios = path.resolve(__dirname, '../../../parity/scenarios')
  const out = path.resolve(__dirname, `../../../parity/results/actual/${id}.json`)
  fs.writeFileSync(
    file,
    JSON.stringify({
      id,
      workbook: 'damp',
      wizard: {
        survey_types: ['damp'],
        additional_works: l.survey_data.additional_works,
        rooms: l.rooms.map((r) => ({ name: r.name, issues: r.issues_identified, ...(r.room_data as object) })),
      },
    })
  )
  try {
    execFileSync('npx', ['tsx', 'scripts/parity/run-engine.ts', path.relative(scenarios, file).replace(/\.json$/, '')], {
      cwd: path.resolve(__dirname, '../..'),
    })
    return JSON.parse(fs.readFileSync(out, 'utf8')).totals.total_inc_vat
  } finally {
    fs.rmSync(file, { force: true })
    fs.rmSync(out, { force: true })
  }
}
const pence = (n: number) => Math.round(n * 100)

// --- steps ----------------------------------------------------------------------
const steps: [string, () => Promise<string | void>][] = [
  ['no token and forged token: 401 on every route', async () => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
    const forged = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: randomUUID(), role: 'authenticated', aud: 'authenticated', exp: 4102444800 })}.${Buffer.alloc(32, 7).toString('base64url')}`
    const tampered = token.replace(/\.[^.]+\./, (m) => {
      const p = JSON.parse(Buffer.from(m.slice(1, -1), 'base64url').toString())
      return `.${b64({ ...p, exp: p.exp + 86400 })}.`
    })
    const routes: [string, string, any?][] = [
      ['GET', 'me'], ['GET', 'jobs'], ['GET', `surveys/${MINE}`], ['PUT', `surveys/${MINE}`, { capture: capture() }],
      ['POST', `surveys/${MINE}/photos`, photo('photo_noauth_1', 'site_details', 'general')],
      ['DELETE', `surveys/${MINE}/photos/photo_noauth_1`], ['POST', `surveys/${MINE}/submit`, {}],
      ['PATCH', `surveys/${MINE}/photos/photo_noauth_1`, { description: 'x' }],
      ['POST', 'transcribe', photo('x', 'x', 'x')],
    ]
    for (const [m, u, b] of routes)
      for (const [name, t] of [['none', null], ['forged', forged], ['tampered', tampered]] as const)
        assert.equal((await call(m, u, b, {}, t)).status, 401, `${m} ${u} ${name}`)
    return `${routes.length} routes x 3`
  }],
  ['me: surveyor', async () => {
    const r = await call('GET', 'me')
    assert.equal(r.status, 200)
    assert.equal(r.body.profile.role, 'surveyor')
    assert.equal(r.body.profile.id, UX_SURVEYOR)
  }],
  ['jobs: exactly the surveys assigned to this profile', async () => {
    const r = await call('GET', 'jobs')
    assert.equal(r.status, 200)
    const want = (must(await db.from('surveys').select('id').eq('surveyor_id', UX_SURVEYOR)) as any[]).map((x) => x.id).sort()
    const got = r.body.jobs.map((j: any) => j.id).sort()
    same(got, want)
    assert.throws(() => same([...got, OTHER], want)) // control
    assert.ok(!got.includes(OTHER))
    const job = r.body.jobs.find((j: any) => j.id === MINE)
    assert.equal(job.booking.id, ids.mine.booking_id)
    assert.equal(job.customer.email, 'delivered@resend.dev')
    assert.ok(!('office_notes' in job) && !('survey_data' in job))
    return `${got.length} of ${(must(await db.from('surveys').select('id')) as any[]).length}`
  }],
  // No admin test account exists, so this calls the route's own query function, not HTTP.
  ['jobs for an admin profile (function level): every survey', async () => {
    const admin: any = (must(await db.from('user_profiles').select('*').eq('role', 'admin').eq('is_active', true).limit(1)) as any[])[0]
    const all = (must(await db.from('surveys').select('id')) as any[]).map((x) => x.id).sort()
    const got = (await listJobs(db as any, admin)).map((j) => j.id).sort()
    same(got, all)
    const mine = await listJobs(db as any, { ...admin, id: UX_SURVEYOR, role: 'surveyor' })
    assert.ok(mine.length > 0 && mine.length < got.length) // control: the role is what widens it
    return `admin ${got.length}, surveyor ${mine.length}`
  }],
  ["another surveyor's job: 403 everywhere, nothing written", async () => {
    const before = await survey(OTHER)
    for (const [m, u, b] of [
      ['GET', `surveys/${OTHER}`], ['PUT', `surveys/${OTHER}`, { capture: capture() }],
      ['POST', `surveys/${OTHER}/photos`, photo('photo_denied_1', 'site_details', 'property_front')],
      ['DELETE', `surveys/${OTHER}/photos/photo_denied_1`], ['POST', `surveys/${OTHER}/submit`, {}],
      ['PATCH', `surveys/${OTHER}/photos/photo_denied_1`, { description: 'x' }],
    ] as [string, string, any?][]) assert.equal((await call(m, u, b)).status, 403, `${m} ${u}`)
    same(await survey(OTHER), before)
    assert.equal((await rooms(OTHER)).length, 0)
    same(await listFiles('survey-photos', `${OTHER}/site_details`), [])
  }],
  ['missing survey 404, bad id 404', async () => {
    assert.equal((await call('GET', `surveys/${randomUUID()}`)).status, 404)
    assert.equal((await call('GET', 'surveys/not-a-uuid')).status, 404)
  }],
  ['inactive profile: 403', async () => {
    must(await db.from('user_profiles').update({ is_active: false }).eq('id', UX_SURVEYOR))
    try {
      assert.equal((await call('GET', 'me')).status, 403)
    } finally {
      must(await db.from('user_profiles').update({ is_active: true }).eq('id', UX_SURVEYOR))
    }
    assert.equal((await call('GET', 'me')).status, 200)
  }],
  ['malformed capture: 400 with the path, nothing written', async () => {
    const bad: any = capture()
    bad.rooms[1].walls[2].length_m = 'four'
    const r = await call('PUT', `surveys/${MINE}`, { capture: bad })
    assert.equal(r.status, 400)
    assert.ok(r.body.issues.some((i: any) => String(i.path).endsWith('rooms.1.walls.2.length_m')), JSON.stringify(r.body.issues))
    assert.equal((await call('PUT', `surveys/${MINE}`, '{not json')).status, 400)
    assert.equal((await survey()).capture_data, null)
    return r.body.issues[0].path
  }],
  ['PUT: rooms in the DB equal toLegacy computed here; replay adds nothing', async () => {
    const opened = await call('GET', `surveys/${MINE}`)
    assert.equal(opened.status, 200)
    const key = randomUUID()
    const first = await call('PUT', `surveys/${MINE}`, { capture: capture() }, { 'Idempotency-Key': key, 'If-Match': opened.body.updated_at })
    assert.equal(first.status, 200, JSON.stringify(first.body))
    const check = async () => {
      const want = legacy(capture())
      const got = await rooms()
      assert.equal(got.length, 2)
      got.forEach((g, i) => {
        same(g.room_data, want.rooms[i].room_data)
        assert.equal(g.id, want.rooms[i].id)
        assert.equal(g.name, want.rooms[i].name)
        same(g.issues_identified, want.rooms[i].issues_identified)
      })
      const wrong = capture()
      wrong.rooms[0].walls[0].length_m += 0.1
      assert.throws(() => same(got[0].room_data, legacy(wrong).rooms[0].room_data)) // control
      const s = await survey()
      same(s.survey_data.additional_works, want.survey_data.additional_works)
      same(s.survey_data.site_details, want.survey_data.site_details)
      assert.equal(s.capture_source, 'native')
      assert.ok(s.survey_tags.length > 0)
      assert.equal(s.survey_completed, false)
      return s
    }
    const a = await check()
    const again = await call('PUT', `surveys/${MINE}`, { capture: capture() }, { 'Idempotency-Key': key })
    assert.equal(again.status, 200)
    assert.equal(again.body.replayed, true)
    const b = await check()
    same(b.capture_data, a.capture_data)
    const got = await call('GET', `surveys/${MINE}`)
    same(got.body.capture, derived(capture()))
    assert.equal(got.body.updated_at, first.body.updated_at)
    return `tags ${a.survey_tags.join(',')}`
  }],
  ['replay heals rooms lost after the survey row was saved', async () => {
    const key = randomUUID()
    assert.equal((await call('PUT', `surveys/${MINE}`, { capture: capture() }, { 'Idempotency-Key': key })).status, 200)
    must(await db.from('survey_rooms').delete().eq('id', R2))
    assert.equal((await call('PUT', `surveys/${MINE}`, { capture: capture() }, { 'Idempotency-Key': key })).status, 200)
    same((await rooms()).map((r) => r.id), [R1, R2])
  }],
  ['stale If-Match: 409 with the current version', async () => {
    const r = await call('PUT', `surveys/${MINE}`, { capture: capture() }, { 'If-Match': '2020-01-01T00:00:00.000Z' })
    assert.equal(r.status, 409)
    assert.equal(r.body.updated_at, (await call('GET', `surveys/${MINE}`)).body.updated_at)
  }],
  ["a room id from another job: 409, that job's room untouched", async () => {
    const stolen = randomUUID()
    must(await db.from('survey_rooms').insert({ id: stolen, survey_id: OTHER, name: 'ZZTEST guard', room_type: 'other', floor_level: 'ground' }))
    try {
      const c = capture()
      c.rooms[1].id = stolen
      const before = (await survey()).capture_data
      assert.equal((await call('PUT', `surveys/${MINE}`, { capture: c })).status, 409)
      same((await survey()).capture_data, before)
      same((await rooms(OTHER)).map((r) => r.name), ['ZZTEST guard'])
    } finally {
      must(await db.from('survey_rooms').delete().eq('id', stolen))
    }
  }],
  ['photo: deterministic path, re-upload keeps one row, saves keep photos', async () => {
    const id = 'photo_zz_room_1'
    const a = await call('POST', `surveys/${MINE}/photos`, photo(id, 'room_inspection', 'damp_evidence', { room_id: R1 }))
    assert.equal(a.status, 200, JSON.stringify(a.body))
    const b = await call('POST', `surveys/${MINE}/photos`, photo(id, 'room_inspection', 'damp_evidence', { room_id: R1 }))
    assert.equal(b.status, 200)
    const want = `${MINE}/room_inspection/${id}.jpg`
    same(await listFiles('survey-photos', `${MINE}/room_inspection`), [want])
    const count = async () => (await survey()).survey_data.photos.filter((p: any) => p.id === id).length
    assert.equal(await count(), 1)
    const row = (await survey()).survey_data.photos[0]
    same([row.storage_path, row.room_id, row.width, row.height, row.file_size], [want, R1, 64, 48, JPEG.length])
    assert.equal((await call('PUT', `surveys/${MINE}`, { capture: capture() })).status, 200)
    assert.equal(await count(), 1)
    const url = db.storage.from('survey-photos').getPublicUrl(want).data.publicUrl
    assert.equal((await fetch(url)).status, 200)
  }],
  ['photo rejects: traversal id, bad step, not a JPEG', async () => {
    const post = async (f: FormData) => (await call('POST', `surveys/${MINE}/photos`, f)).status
    assert.equal(await post(photo('../../evil_name', 'room_inspection', 'general')), 400)
    assert.equal(await post(photo('photo_badstep_1', 'sketch', 'general')), 400)
    assert.equal(await post(photo('photo_notjpeg_1', 'room_inspection', 'general', {}, Buffer.from('hello world'))), 415)
    assert.equal((await survey()).survey_data.photos.length, 1)
  }],
  ['concurrent saves and photo uploads: every photo kept, rooms match the stored capture', async () => {
    const variant = (i: number) => {
      const c = capture()
      c.rooms[0].name = `Lounge v${i}`
      c.rooms[0].walls[0].length_m = 4 + i / 10
      if (i % 2) c.rooms.pop()
      return c
    }
    const n = [1, 2, 3, 4, 5]
    const out = await Promise.all(
      n.flatMap((i) => [
        call('PUT', `surveys/${MINE}`, { capture: variant(i) }, { 'Idempotency-Key': randomUUID() }),
        call('POST', `surveys/${MINE}/photos`, photo(`photo_zz_race_${i}`, 'room_inspection', 'general')),
      ])
    )
    same(out.map((r) => r.status), out.map(() => 200))
    const s = await survey()
    assert.equal(s.survey_data.photos.filter((p: any) => p.id.startsWith('photo_zz_race_')).length, 5)
    const { _sync, ...stored } = s.capture_data
    const want = toLegacy(stored)
    const got = await rooms()
    same(got.map((r) => [r.id, r.name, r.room_data]), want.rooms.map((r) => [r.id, r.name, r.room_data]))
    return `winner ${stored.rooms[0].name}, ${got.length} room(s)`
  }],
  ['delete photo: object and row gone, repeat is harmless', async () => {
    for (let i = 1; i <= 5; i++) assert.equal((await call('DELETE', `surveys/${MINE}/photos/photo_zz_race_${i}`)).status, 200)
    assert.equal((await call('DELETE', `surveys/${MINE}/photos/photo_zz_race_1`)).body.deleted, false)
    same((await survey()).survey_data.photos.map((p: any) => p.id), ['photo_zz_room_1'])
    assert.equal((await listFiles('survey-photos', `${MINE}/room_inspection`)).length, 1)
  }],
  ['original copy, re-annotation, edit and delete of one photo', async () => {
    const id = 'photo_zz_annot_1'
    const main = `${MINE}/room_inspection/${id}.jpg`
    const orig = `${MINE}/room_inspection/${id}.orig.jpg`
    const url = `surveys/${MINE}/photos`
    const row = async () => (await survey()).survey_data.photos.filter((p: any) => p.id === id)
    const files = async () => (await listFiles('survey-photos', `${MINE}/room_inspection`)).filter((f) => f.includes(id)).sort()

    assert.equal((await call('POST', url, photo(id, 'room_inspection', 'general'))).status, 200)
    const o = await call('POST', url, photo(id, 'room_inspection', 'general', { variant: 'original' }))
    same([o.status, o.body.original_path], [200, orig])
    same(await files(), [main, orig].sort())
    same((await row()).length, 1)

    assert.throws(() => differ(JPEG, JPEG)) // control: the comparison can fail
    assert.equal((await call('POST', url, photo(id, 'room_inspection', 'general', {}, ANNOTATED))).status, 200)
    differ(await stored(main), await stored(orig))
    assert.equal(hash(await stored(main)), hash(ANNOTATED))
    const replaced = await row()
    same([replaced.length, replaced[0].file_size], [1, ANNOTATED.length])
    assert.ok(replaced[0].updated_at)

    const patched = await call('PATCH', `${url}/${id}`, { description: '  Tide mark  ', visibility: 'office' })
    assert.equal(patched.status, 200, JSON.stringify(patched.body))
    same((await row())[0], { ...replaced[0], description: 'Tide mark', visibility: 'office' })
    assert.equal((await call('PATCH', `${url}/${id}`, { category: ' ' })).status, 400)
    assert.equal((await call('PATCH', `${url}/${id}`, { description: 'a'.repeat(501) })).status, 400)
    assert.equal((await call('PATCH', `${url}/photo_zz_missing`, { description: 'x' })).status, 404)

    assert.equal((await call('DELETE', `${url}/${id}`)).body.deleted, true)
    same(await files(), [])
    same(await row(), [])
    assert.equal((await call('DELETE', `${url}/${id}`)).body.deleted, false)
  }],
  ['plan SVG in storage, customer variant', async () => {
    assert.equal((await call('PUT', `surveys/${MINE}`, { capture: capture() })).status, 200)
    const p = (await survey()).plan_svg_path
    same(await listFiles('company-assets', `survey-plans/${MINE}`), [p])
    const res = await fetch(db.storage.from('company-assets').getPublicUrl(p).data.publicUrl)
    const svg = await res.text()
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type') ?? '', /image\/svg\+xml/)
    assert.ok(svg.startsWith('<svg') && svg.includes('Lounge'))
    assert.doesNotMatch(svg.replace(/<[^>]*>/g, ' '), /\d\s*m\b/)
    return p
  }],
  ['costing from the DB equals run-engine on the same capture, to the penny', async () => {
    const live = await costFromDb()
    const local = costFromRunEngine(capture())
    assert.ok(live > 100)
    assert.equal(pence(live), pence(local))
    const wrong = capture()
    wrong.rooms[0].walls[0].length_m += 0.5
    assert.notEqual(pence(costFromRunEngine(wrong)), pence(live)) // control
    return `£${live.toFixed(2)} = £${local.toFixed(2)}`
  }],
  ['submit without a front photo: 422 naming it, nothing changed', async () => {
    const r = await call('POST', `surveys/${MINE}/submit`, {})
    assert.equal(r.status, 422)
    same(r.body.checks.filter((c: any) => c.severity === 'block').map((c: any) => c.id), ['front_photo'])
    assert.equal((await survey()).survey_completed, false)
    assert.equal((await notes()).length, 0)
  }],
  ['submit: completes once, one notification per office user, enquiry moved', async () => {
    assert.equal((await call('POST', `surveys/${MINE}/photos`, photo('photo_zz_front_1', 'site_details', 'property_front'))).status, 200)
    const both = await Promise.all([call('POST', `surveys/${MINE}/submit`, {}), call('POST', `surveys/${MINE}/submit`, {})])
    same(both.map((r) => r.status), [200, 200])
    assert.equal((await call('POST', `surveys/${MINE}/submit`, {})).body.already_completed, true)
    const s = await survey()
    same([s.survey_completed, s.status, s.survey_data.wizard_completed], [true, 'completed', true])
    const e: any = must(await db.from('enquiries').select('status').eq('id', ENQUIRY).single())
    assert.equal(e.status, 'survey_complete')
    const office = must(await db.from('user_profiles').select('id, role').in('role', ['admin', 'office']).eq('is_active', true)) as any[]
    same((await notes()).map((n) => n.user_id).sort(), office.map((o) => o.id).sort())
    const officeRole = office.filter((o) => o.role === 'office').map((o) => o.id)
    assert.equal((await notes()).filter((n) => officeRole.includes(n.user_id)).length, 1)
    return `${office.length} recipients, 1 row each`
  }],
  ['resubmitting leaves an on-hold lead on hold, and heals one left at booked', async () => {
    const after = async (status: string) => {
      must(await db.from('enquiries').update({ status }).eq('id', ENQUIRY))
      assert.equal((await call('POST', `surveys/${MINE}/submit`, {})).status, 200)
      return (must(await db.from('enquiries').select('status').eq('id', ENQUIRY).single()) as any).status
    }
    assert.equal(await after('on_hold'), 'on_hold')
    assert.equal(await after('booked'), 'survey_complete')
  }],
  ['a save after completion does not un-complete it', async () => {
    assert.equal((await call('PUT', `surveys/${MINE}`, { capture: capture() })).status, 200)
    const s = await survey()
    same([s.survey_completed, s.status, s.survey_data.wizard_completed, s.survey_data.photos.length], [true, 'completed', true, 2])
  }],
  ['report: the sketch-plan section carries the plan, and the live page shows it', async () => {
    const quiet = [console.error, console.warn]
    console.error = console.warn = () => {} // no app origin here: the LLM text falls back
    const report: any = await generateReport(MINE, db).finally(() => ([console.error, console.warn] = quiet))
    const row: any = must(await db.from('survey_reports').select('*').eq('id', report.id).single())
    const section = row.sections.find((x: any) => x.key === 'sketch_plan')
    const plan = (await survey()).plan_svg_path
    assert.equal(section.data.plan_svg_path, plan)
    assert.ok(!row.sections.some((x: any) => x.key !== 'sketch_plan' && JSON.stringify(x).includes(plan))) // control

    const page = async () => (await fetch(`${API}/report/${report.id}?token=zztest-${MINE}`)).text()
    must(await db.from('survey_reports').update({ status: 'published', publish_token: `zztest-${MINE}` }).eq('id', report.id))
    try {
      const html = await page()
      assert.match(html, new RegExp(`<img[^>]+src="[^"]*${plan}"`))
      const data = { ...section, data: {} } // control: without the plan the page has no such image
      const sections = row.sections.map((x: any) => (x.key === 'sketch_plan' ? data : x))
      must(await db.from('survey_reports').update({ sections }).eq('id', report.id))
      assert.ok(!(await page()).includes(plan))
    } finally {
      must(await db.from('survey_reports').update({ sections: row.sections, status: row.status, publish_token: row.publish_token }).eq('id', report.id))
    }
    return `report ${report.id}`
  }],
]

async function main() {
  await reset()
  if (process.argv.includes('--reset')) return console.log('ZZTEST job reset')
  token = await signIn('SURVEYOR')
  let failed = 0
  for (const [name, fn] of steps) {
    try {
      const note = await fn()
      console.log(`PASS  ${name}${note ? `  [${note}]` : ''}`)
    } catch (e) {
      failed++
      console.log(`FAIL  ${name}\n      ${String((e as Error).message).slice(0, 700)}`)
    }
  }
  console.log(`${steps.length - failed}/${steps.length} passed`)
  process.exit(failed ? 1 : 0)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
