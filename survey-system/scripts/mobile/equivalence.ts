/**
 * The four full-coverage scenarios, captured natively and submitted through the
 * live mobile API on ZZTEST jobs, then costed from the stored rows and compared
 * with the oracle's expected totals.
 *   npx tsx scripts/mobile/equivalence.ts --setup   create the jobs
 *   npx tsx scripts/mobile/equivalence.ts           run (resets the four first)
 *   npx tsx scripts/mobile/equivalence.ts --reset   back to "booked, nothing captured"
 */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import * as fs from 'fs'
import * as path from 'path'
import { setSupabaseOverride } from '../../src/lib/supabase-client'
import { loadPricingConfig } from '../../src/lib/pricing-data'
import { acceptSuggestion, applyDerivations, toLegacy, type CaptureV2 } from '../../src/lib/survey-core'
import { asNative } from '../core/native'
import { buildRooms, buildWizardData, costSurvey, loadSectionMeta, type Scenario } from '../parity/run-engine'
import { MANIFEST, must, photo, request, resetSurvey, serviceClient, signIn, UX_SURVEYOR } from './env'
import { createJobs, type Job } from './zztest-setup'

const TYPES = ['damp', 'condensation', 'timber', 'woodworm'] as const
type Type = (typeof TYPES)[number]
const PARITY = path.resolve(__dirname, '../../../parity')

const JOBS: Job[] = [
  ...TYPES.map((t, i) => ({
    key: `eq_${t}`,
    name: `ZZTEST Equivalence ${t[0].toUpperCase()}${t.slice(1)}`,
    surveyor: UX_SURVEYOR,
    start: `${16 + i}:00`,
    end: `${17 + i}:00`,
    surveyType: t,
  })),
  { key: 'ui_damp', name: 'ZZTEST Works Damp', surveyor: UX_SURVEYOR, start: '20:00', end: '21:00', surveyType: 'damp' },
]

// The quantity altered in memory for the control, per scenario.
const ALTER: Record<Type, [string, string]> = {
  damp: ['damp', 'dpc_wall_length'],
  condensation: ['condensation', 'trickle_boost_fan_count'],
  timber: ['timber_decay', 'flooring_area'],
  woodworm: ['woodworm', 'spray_floor_area'],
}

const db = serviceClient()
setSupabaseOverride(db as any)
const manifest = () => JSON.parse(fs.readFileSync(MANIFEST, 'utf8'))
const readJson = (file: string) => JSON.parse(fs.readFileSync(path.join(PARITY, file), 'utf8'))

/** The oracle's totals, with the workbook's own summation defects put back as compare.py does. */
function expectedTotals(id: string, scenario: any) {
  const expected = readJson(`results/expected/${id}.json`)
  const t = { ...expected.totals }
  for (const dev of scenario.workbook_summation_defects ?? []) {
    if (dev.fields) continue // only hours in these scenarios, which are not compared here
    const total = Number(expected.lines[dev.line].total)
    t.subtotal_ex_vat += total
    t.vat += total * 0.2
    t.total_inc_vat += total * 1.2
  }
  return t
}

function assertTotals(actual: any, expected: any) {
  for (const k of ['subtotal_ex_vat', 'vat', 'total_inc_vat']) {
    assert.ok(Math.abs(actual[k] - expected[k]) < 0.005, `${k}: got ${actual[k]}, expected ${expected[k]}`)
  }
}

async function run(type: Type, token: string, config: Record<string, number>, sectionMeta: any) {
  const ids = manifest()[`eq_${type}`]
  const id = `full-coverage-${type}`
  const scenario: Scenario = readJson(`scenarios/${id}.json`)
  const rows = buildRooms(scenario).map((r) => ({ ...r, id: randomUUID() }))
  let capture: CaptureV2 = asNative(buildWizardData(scenario), rows)

  // An unaccepted suggestion that must not reach the costing: a treated wall with
  // nothing on it, whose fillet joint the scenario never entered.
  const kitchen = type === 'damp' ? capture.rooms.find((r) => r.name.startsWith('Kitchen (membrane')) : undefined
  if (type === 'damp') {
    assert.ok(kitchen)
    const wall = {
      id: `${kitchen.id}-zz`, label: 'ZZTEST wall', length_m: 3, skirting_length: 0,
      affected: [], has_wallpaper: false, radiators: 0, sockets: 0, readings: [],
    }
    kitchen.walls.push(wall)
    kitchen.work['damp.membrane'].wall_ids = [wall.id]
    capture = applyDerivations(capture).capture
    const joint = capture.rooms.find((r) => r.id === kitchen.id)!.work['damp.wall_floor_joint']
    assert.equal(joint?.source.fillet_joint_length, 'suggested')
  }

  const url = `surveys/${ids.survey_id}`
  const call = (method: string, to: string, body?: unknown, headers: Record<string, string> = {}) =>
    request(method, to, body, headers, token)
  const put = async (c: CaptureV2) => {
    const opened = await call('GET', url)
    assert.equal(opened.status, 200, `GET ${opened.status}`)
    const r = await call('PUT', url, { capture: c }, { 'Idempotency-Key': randomUUID(), 'If-Match': opened.body.updated_at })
    assert.equal(r.status, 200, JSON.stringify(r.body))
  }

  await put(capture)
  const early = await call('POST', `${url}/submit`, {})
  assert.equal(early.status, 422, JSON.stringify(early.body))
  const blocks: any[] = early.body.checks.filter((c: any) => c.severity === 'block')
  assert.ok(blocks.length > 0)

  let changed = false
  for (const check of blocks) {
    const [code] = check.id.split(':')
    const room = capture.rooms.find((r) => r.id === check.roomId)
    if (code === 'front_photo') {
      const r = await call('POST', `${url}/photos`, photo(`photo_zz_eq_${type}`, 'site_details', 'property_front'))
      assert.equal(r.status, 200, JSON.stringify(r.body))
      console.log('  filled: front photo')
    } else if (code === 'no_finding' && room && (check.field === 'damp' || check.field === 'condensation')) {
      const issue = check.field as 'damp' | 'condensation'
      room.findings[issue] = { ...room.findings[issue], urgency: 'green' }
      changed = true
      console.log(`  filled: ${room.name} urgency = green`)
    } else if (code === 'wall_reading' && room) {
      const wall = room.walls.find((w) => w.id === check.wallId)!
      wall.readings.push({ height_m: 0.3, value: 20 })
      changed = true
      console.log(`  filled: ${room.name} ${wall.label} reading 20% WME at 0.3 m`)
    } else {
      assert.fail(`no neutral answer for: ${check.message}`)
    }
  }
  if (changed) await put(capture)

  const done = await call('POST', `${url}/submit`, {})
  assert.equal(done.status, 200, JSON.stringify(done.body))

  const survey: any = must(await db.from('surveys').select('*').eq('id', ids.survey_id).single())
  const stored = must(
    await db.from('survey_rooms').select('*').eq('survey_id', ids.survey_id).order('display_order')
  ) as any[]
  const enquiry: any = must(await db.from('enquiries').select('status').eq('id', ids.enquiry_id).single())
  assert.deepEqual(
    [enquiry.status, survey.survey_completed, survey.capture_source],
    ['survey_complete', true, 'native']
  )

  const cost = async (rooms: any[]) => {
    const out = await costSurvey(survey.survey_data, rooms, config, sectionMeta)
    assert.deepEqual(out.missingTemplates, [])
    return out.summary.totals
  }
  const expected = expectedTotals(id, scenario)
  const actual = await cost(stored)
  assertTotals(actual, expected)

  // Control: the comparison fails when one stored quantity is different.
  const [iface, field] = ALTER[type]
  const altered = JSON.parse(JSON.stringify(stored))
  const target = altered.find((r: any) => typeof r.room_data?.[iface]?.[field] === 'number')
  assert.ok(target, `no ${iface}.${field} to alter`)
  target.room_data[iface][field] += 10
  const wrong = await cost(altered)
  assert.throws(() => assertTotals(wrong, expected), 'control: an altered quantity still matched')

  if (kitchen) {
    const row = stored.find((r) => r.id === kitchen.id)!
    assert.equal(row.room_data.damp.fillet_joint_length, undefined)
    assert.ok(
      done.body.warnings.some((w: any) => w.id.startsWith('suggestion:') && w.itemId === 'damp.wall_floor_joint'),
      'no suggestion warning'
    )
    const accepted = acceptSuggestion(capture, {
      roomId: kitchen.id, itemId: 'damp.wall_floor_joint', field: 'fillet_joint_length',
    })
    const emitted = toLegacy(accepted).rooms.find((r) => r.id === kitchen.id)!.room_data as any
    assert.equal(emitted.damp.fillet_joint_length, 3) // control: accepted, it would be there
  }
  return `£${actual.total_inc_vat.toFixed(2)} inc VAT = expected £${expected.total_inc_vat.toFixed(2)}`
}

async function main() {
  if (process.argv.includes('--setup')) return createJobs(JOBS)
  const ids = manifest()
  for (const type of TYPES) {
    const job = ids[`eq_${type}`]
    assert.ok(job?.booking_id, `eq_${type} is not set up: run with --setup`)
    await resetSurvey(db, job.survey_id, job.enquiry_id)
  }
  if (process.argv.includes('--reset')) return console.log('ZZTEST equivalence jobs reset')

  const token = await signIn('SURVEYOR')
  const config = await loadPricingConfig()
  const sectionMeta = await loadSectionMeta(db)
  let failed = 0
  for (const type of TYPES) {
    console.log(type)
    try {
      console.log(`PASS  ${type}  [${await run(type, token, config, sectionMeta)}]`)
    } catch (e) {
      failed++
      console.log(`FAIL  ${type}\n      ${String((e as Error).message).slice(0, 700)}`)
    }
  }
  console.log(`${TYPES.length - failed}/${TYPES.length} passed`)
  process.exit(failed ? 1 : 0)
}
main().catch((e) => {
  console.error(e)
  process.exit(1)
})
