/**
 * survey-core round trip: toLegacy(fromLegacy(x)) must equal x, and the
 * round-tripped (and derived) data must map to the same costing line inputs.
 *
 *   npx tsx scripts/core/roundtrip.ts          all parity scenarios
 *   npx tsx scripts/core/roundtrip.ts --live   all real surveys (SELECT only)
 *
 * Prints ids, key paths and pass/fail only; never survey content.
 */
import * as fs from 'fs'
import * as path from 'path'
import { createClient } from '@supabase/supabase-js'
import { mapSurveyToLineInputs } from '../../src/lib/survey-mapping'
import { applyDerivations } from '../../src/lib/survey-core/derive'
import { fromLegacy, toLegacy } from '../../src/lib/survey-core/legacy'
import { isShown } from '../../src/lib/survey-core/active'
import { getItem, type WorkField } from '../../src/lib/survey-core/catalogue'
import type { WorkItemState } from '../../src/lib/survey-core/types'
import { asNative } from './native'

const SCENARIOS = path.resolve(__dirname, '../../../parity/scenarios')
const CREDS_FILE = '/home/dominic/.credentials/.ttdp-supabase-credentials'
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v))

/** Every template key resolves to itself, so line inputs name the line. */
class EveryTemplate extends Map<string, string | null> {
  get(key: string) {
    return key
  }
}
const lookup: Parameters<typeof mapSurveyToLineInputs>[2] = {
  damp: new EveryTemplate(),
  condensation: new EveryTemplate(),
  timber: new EveryTemplate(),
  woodworm: new EveryTemplate(),
  site_preparation: new EveryTemplate(),
}
const lines = (s: { survey_data: any; rooms: any[] }) =>
  JSON.stringify(mapSurveyToLineInputs(s.survey_data, s.rooms, lookup))

/** Which cost lines differ after a native rebuild (line keys only). */
function nativeDiff(s: { survey_data: any; rooms: any[] }): string[] {
  const flat = (json: string) =>
    Object.entries(JSON.parse(json) as Record<string, any[]>).flatMap(([type, ls]) =>
      ls.map((l) => `${type}:${l.templateId}=${l.inputQuantity ?? ''}/${l.wallThickness ?? ''}`)
    )
  const a = flat(lines(s))
  const b = flat(lines(toLegacy(asNative(s.survey_data, s.rooms))))
  return [...a.filter((l) => !b.includes(l)).map((l) => `-${l}`), ...b.filter((l) => !a.includes(l)).map((l) => `+${l}`)]
}

/**
 * A line that vanishes natively only because it came from an @deprecated field
 * (brick courses, piv_count, fan_recommended). fromLegacy keeps those for real
 * imports; a native capture has no way to create them.
 */
function explainedByDeprecated(s: { survey_data: any; rooms: any[] }, line: string): boolean {
  const some = (issue: string, test: (d: any) => boolean) =>
    s.rooms.some((r) => r.room_data?.[issue] && test(r.room_data[issue]))
  if (line.startsWith('-damp:dpc_traditional:')) {
    return some('damp', (d) => d.dpc_wall_depth > 0 && d.dpc_wall_thickness_m === undefined)
  }
  if (/^-condensation:piv_(loft|wall):/.test(line)) {
    const aw = s.survey_data.additional_works
    return aw?.piv_count > 0 && !aw.condensation_piv?.piv_recommended
  }
  if (line.startsWith('-condensation:humidistat_fan:')) {
    return some('condensation', (d) => d.fan_recommended === true && d.extraction_needed === undefined)
  }
  return false
}

/** Path of the first difference, or null. Absent and 0 / null / false all differ. */
function firstDiff(a: any, b: any, at = '$'): string | null {
  if (a === b) return null
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return at
  if (Array.isArray(a) !== Array.isArray(b)) return at
  for (const key of Array.from(new Set([...Object.keys(a), ...Object.keys(b)]))) {
    if ((a[key] === undefined) !== (b[key] === undefined)) return `${at}.${key}`
    const found = firstDiff(a[key], b[key], `${at}.${key}`)
    if (found) return found
  }
  return null
}

interface Survey {
  id: string
  survey_data: any
  rooms: any[]
}

/**
 * Every imported quantity, edited, must reach the legacy field it is bound to.
 * Catches edits swallowed because the original value is written back instead.
 */
function editsReachLegacy(s: Survey): string[] {
  const failures: string[] = []
  const shownIn = (room: number | undefined) => (itemId: string, f: WorkField) => {
    const c = fromLegacy(s.survey_data, s.rooms)
    return isShown({ capture: c, room: room === undefined ? undefined : c.rooms[room] }, getItem(itemId)!, f)
  }
  const probe = (shown: ReturnType<typeof shownIn>, find: (c: any) => Record<string, WorkItemState>, read: (out: any) => any) => {
    for (const [itemId, state] of Object.entries(find(fromLegacy(s.survey_data, s.rooms)))) {
      for (const f of getItem(itemId)?.fields ?? []) {
        const value = state.values[f.field]
        if (typeof value !== 'number' || !shown(itemId, f)) continue
        const capture = fromLegacy(s.survey_data, s.rooms)
        find(capture)[itemId].values[f.field] = value + 1
        const out = read(toLegacy(capture))?.[f.iface ?? getItem(itemId)!.iface]
        if (out?.[f.field] !== value + 1) failures.push(`edit to ${itemId}.${f.field} is lost`)
      }
    }
  }
  s.rooms.forEach((_, i) => probe(shownIn(i), (c) => c.rooms[i].work, (out) => out.rooms[i].room_data))
  probe(
    shownIn(undefined), // fields hidden from the surveyor cannot be edited
    (c) => c.property_works,
    (out) => ({ additional: out.survey_data.additional_works, piv: out.survey_data.additional_works?.condensation_piv })
  )
  return Array.from(new Set(failures))
}

/** Returns the list of failures for one survey. */
function check(s: Survey): string[] {
  const failures: string[] = []
  const input = clone({ survey_data: s.survey_data, rooms: s.rooms })
  const before = JSON.stringify(input)
  const capture = fromLegacy(input.survey_data, input.rooms)
  const back = toLegacy(capture)
  const diff = firstDiff(input, back)
  if (diff) failures.push(`round trip differs at ${diff}`)
  const derived = toLegacy(applyDerivations(capture).capture)
  const expected = lines(input)
  if (lines(back) !== expected) failures.push('round-tripped line inputs differ')
  if (lines(derived) !== expected) failures.push('derived line inputs differ')
  const missing = nativeDiff(input)
  if (missing.length && !missing.every((l) => explainedByDeprecated(input, l))) {
    failures.push(`native rebuild line inputs differ: ${missing.join(' ')}`)
  } else if (missing.length) console.log(`note ${s.id}  ${missing.length} line(s) priced from deprecated fields only`)
  failures.push(...editsReachLegacy(input as Survey))
  if (JSON.stringify(input) !== before) failures.push('input was mutated')
  // The capture is stored as JSON, so it must survive serialisation.
  if (firstDiff(back, toLegacy(clone(capture)))) failures.push('differs after JSON serialisation')
  return failures
}

function scenarios(): Survey[] {
  return fs
    .readdirSync(SCENARIOS)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((file) => {
      // Same shapes as scripts/parity/run-engine.ts buildWizardData / buildRooms.
      const s = JSON.parse(fs.readFileSync(path.join(SCENARIOS, file), 'utf8'))
      return {
        id: s.id,
        survey_data: {
          survey_types: s.wizard.survey_types,
          site_details: {},
          external_inspection: {},
          additional_works: s.wizard.additional_works ?? {},
        },
        rooms: s.wizard.rooms.map((r: any, i: number) => ({
          id: `parity-room-${i + 1}`,
          survey_id: 'parity-scenario',
          name: r.name,
          room_type: 'other',
          floor_level: 'ground',
          display_order: i,
          issues_identified: r.issues,
          room_data: {
            ...(r.damp ? { damp: r.damp } : {}),
            ...(r.condensation ? { condensation: r.condensation } : {}),
            ...(r.timber_decay ? { timber_decay: r.timber_decay } : {}),
            ...(r.woodworm ? { woodworm: r.woodworm } : {}),
          },
          is_completed: true,
        })),
      }
    })
}

async function liveSurveys(): Promise<Survey[]> {
  const raw = fs.readFileSync(CREDS_FILE, 'utf8')
  const get = (key: string) =>
    raw.match(new RegExp(`^(?:export\\s+)?${key}=["']?([^"'\\n]+)["']?$`, 'm'))?.[1].trim()
  const url = get('TTDP_SUPABASE_URL')
  const key = get('TTDP_SUPABASE_SERVICE_ROLE_KEY')
  if (!url || !key) throw new Error('TTDP Supabase credentials not found in credentials file')
  const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
  const all = async (table: string, columns: string) => {
    const rows: any[] = []
    for (let from = 0; ; from += 1000) {
      const { data, error } = await client.from(table).select(columns).order('id').range(from, from + 999)
      if (error) throw new Error(`${table} read failed: ${error.message}`)
      rows.push(...data)
      if (data.length < 1000) return rows
    }
  }
  const [surveys, rooms] = await Promise.all([all('surveys', 'id, survey_data'), all('survey_rooms', '*')])
  return surveys.map((s) => ({
    id: s.id,
    survey_data: s.survey_data ?? {},
    rooms: rooms.filter((r) => r.survey_id === s.id).sort((a, b) => a.display_order - b.display_order),
  }))
}

/** Each control breaks a round trip on purpose and must be detected. */
function controls(all: Survey[]): string[] {
  const survey = all.find((s) => s.id === 'full-coverage-damp')!
  const passed: string[] = []

  const input = clone({ survey_data: survey.survey_data, rooms: survey.rooms })
  const mutated = fromLegacy(input.survey_data, input.rooms)
  mutated.rooms[0].work['damp.membrane'].values.overtape_length = 999
  const out = toLegacy(mutated)
  if (!firstDiff(input, out) || lines(out) === lines(input)) passed.push('mutated quantity')

  // Without the record of absent keys the guard writes 0, changing the price.
  const bare = clone({ survey_data: survey.survey_data, rooms: survey.rooms })
  const room = bare.rooms.find((r: any) => r.room_data.damp?.wall_treatment === 'tanking')
  delete room.room_data.damp.dubbing_out_area
  delete room.room_data.damp.renovating_plaster_area
  const capture = fromLegacy(bare.survey_data, bare.rooms)
  for (const r of capture.rooms) if (r.passthrough) delete (r.passthrough.blocks as any).damp.dubbing_out_area
  const dropped = toLegacy(capture)
  if (!firstDiff(bare, dropped) || lines(dropped) === lines(bare)) passed.push('dropped absent-guard key')
  return passed
}

async function main() {
  const live = process.argv.includes('--live')
  const surveys = live ? await liveSurveys() : scenarios()
  let failed = 0
  for (const s of surveys) {
    let failures: string[]
    try {
      failures = check(s)
    } catch (err) {
      failures = [`threw ${(err as Error).name}: ${(err as Error).message}`]
    }
    if (failures.length) failed++
    console.log(`${failures.length ? 'FAIL' : 'pass'} ${s.id}${failures.length ? `  ${failures.join('; ')}` : ''}`)
  }
  const undetected = controls(scenarios())
  console.log(
    undetected.length
      ? `CONTROLS NOT DETECTED: ${undetected.join(', ')}`
      : 'controls: mutated quantity and dropped absent-guard key both detected'
  )
  console.log(`${surveys.length - failed}/${surveys.length} ${live ? 'live surveys' : 'scenarios'} pass`)
  process.exit(failed || undetected.length || !surveys.length ? 1 : 0)
}

main().catch((err) => {
  console.error('roundtrip failed:', err.message)
  process.exit(1)
})
