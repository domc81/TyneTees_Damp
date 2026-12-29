/**
 * survey-core unit fixtures (assert style, no framework).
 *   npx tsx scripts/core/fixtures.ts
 */
import assert from 'node:assert/strict'
import { mapSurveyToLineInputs } from '../../src/lib/survey-mapping'
import {
  acceptSuggestion,
  applyDerivations,
  fromLegacy,
  isItemActive,
  renderPlanSvg,
  runChecks,
  toLegacy,
  type CaptureRoom,
  type CaptureV2,
  type CaptureWall,
  type FieldValue,
  type ValueSource,
  type WorkItemState,
} from '../../src/lib/survey-core'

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
/** `type/section:line` -> quantity. */
function lines(c: CaptureV2): Record<string, number> {
  const s = toLegacy(c)
  const out: Record<string, number> = {}
  const mapped = mapSurveyToLineInputs(s.survey_data, s.rooms as never, lookup)
  for (const [type, inputs] of Object.entries(mapped)) {
    for (const i of inputs) out[`${type}/${i.templateId}`] = Number(i.inputQuantity.toFixed(6))
  }
  return out
}

const room = (patch: Partial<CaptureRoom> = {}, id = 'r1'): CaptureRoom => {
  const wall = (n: number, length_m: number): CaptureWall => ({
    id: `${id}-w${n}`,
    label: ['Front', 'Right', 'Rear', 'Left'][n - 1],
    length_m,
    affected: [],
    has_wallpaper: false,
    radiators: 0,
    sockets: 0,
    readings: [],
  })
  return {
    id,
    name: `Room ${id}`,
    floor_level: 'ground',
    shape: { length_m: 4, width_m: 3, height_m: 2.4 },
    walls: [wall(1, 4), wall(2, 3), wall(3, 4), wall(4, 3)],
    issues: ['damp'],
    findings: {},
    work: {},
    ...patch,
  }
}
const survey = (rooms: CaptureRoom[], property_works: CaptureV2['property_works'] = {}): CaptureV2 => ({
  version: 2,
  site: {
    inspection_date: '2026-01-05',
    weather: 'dry',
    temperature_c: 8,
    property_type: 'terraced',
    construction_type: 'solid_brick',
    approx_build_year: '1920s',
  },
  external: {
    building_defects_found: false,
    building_defects: [],
    wall_tie_concern: false,
    cracking_concern: false,
  },
  rooms,
  property_works,
  proposal_items: [],
  limitations: [],
  travel: { distance_from_office: 10, num_men_travelling: 2 },
})
const on = (
  values: Record<string, FieldValue> = {},
  wall_ids?: string[],
  source: ValueSource = 'surveyor'
): WorkItemState => ({
  on: true,
  wall_ids,
  values,
  source: Object.fromEntries(Object.keys(values).map((k) => [k, source])),
})

function freeze<T>(value: T): T {
  if (value && typeof value === 'object') {
    Object.values(value).forEach(freeze)
    Object.freeze(value)
  }
  return value
}
const derive = (c: CaptureV2) => applyDerivations(freeze(c)).capture
const thaw = <T>(v: T): T => JSON.parse(JSON.stringify(v))
const data = (c: CaptureV2, i = 0) => toLegacy(c).rooms[i].room_data

const tests: [string, () => void][] = []
const test = (name: string, fn: () => void) => tests.push([name, fn])

const membrane = () =>
  survey([room({ work: { 'damp.membrane': on({ membrane_height: '1.2m' }, ['r1-w1', 'r1-w2']) } })])

const svgs: string[] = [] // --print-svg: for an external XML parse

test('membrane lengths are calculated from the selected walls', () => {
  const c = derive(membrane())
  const state = c.rooms[0].work['damp.membrane']
  assert.deepEqual(state.values.membrane_wall_lengths, [4, 3])
  assert.equal(state.source.membrane_wall_lengths, 'calculated')
  assert.deepEqual(data(c).damp?.membrane_wall_lengths, [4, 3])
  assert.equal(lines(c)['damp/wall_membrane:wall_membrane_1_2m'], 7 * 1.2)
  assert.equal(data(c).damp?.walls.length, 2)
})

test('fillet is suggested and only costed once accepted', () => {
  const c = derive(membrane())
  assert.equal(c.rooms[0].work['damp.wall_floor_joint'].values.fillet_joint_length, 7)
  assert.equal(data(c).damp?.fillet_joint_length, undefined)
  assert.ok(runChecks(c, { photos: [] }).some((x) => x.severity === 'warn' && x.field === 'fillet_joint_length'))
  const accepted = acceptSuggestion(freeze(c), {
    roomId: 'r1',
    itemId: 'damp.wall_floor_joint',
    field: 'fillet_joint_length',
  })
  assert.equal(data(accepted).damp?.fillet_joint_length, 7)
})

test('a surveyor override survives a geometry change; a calculated value follows it', () => {
  const first = thaw(derive(membrane()))
  first.rooms[0].walls[0].length_m = 5
  assert.deepEqual(data(derive(first)).damp?.membrane_wall_lengths, [5, 3])

  const overridden = thaw(first)
  overridden.rooms[0].work['damp.membrane'].values.membrane_wall_lengths = [2]
  overridden.rooms[0].work['damp.membrane'].source.membrane_wall_lengths = 'surveyor'
  const result = applyDerivations(freeze(overridden))
  assert.deepEqual(data(result.capture).damp?.membrane_wall_lengths, [2])
  const drift = result.provenance.find((p) => p.field === 'membrane_wall_lengths')
  assert.deepEqual(drift?.derived, [5, 3])
})

test('a calculated value is removed when its inputs go', () => {
  const c = thaw(derive(membrane()))
  c.rooms[0].work['damp.membrane'].wall_ids = []
  assert.equal(derive(c).rooms[0].work['damp.membrane'].values.membrane_wall_lengths, undefined)
})

test('no geometry yields no value rather than 0', () => {
  const c = derive(survey([room({ shape: {}, work: { 'damp.strip_floor': on() } })]))
  assert.equal(c.rooms[0].work['damp.strip_floor'].values.strip_floor_area, undefined)
})

test('tanking sub-coats wait for an accepted tanking area', () => {
  const c = derive(survey([room({ work: { 'damp.tanking': on({}, ['r1-w1']) } })]))
  assert.equal(c.rooms[0].work['damp.tanking'].values.tanking_area, 9.6)
  assert.equal(c.rooms[0].work['damp.tanking'].values.dubbing_out_area, undefined)
  assert.equal(data(c).damp?.dubbing_out_area, 0)
  const accepted = derive(acceptSuggestion(c, { roomId: 'r1', itemId: 'damp.tanking', field: 'tanking_area' }))
  assert.equal(data(accepted).damp?.dubbing_out_area, 9.6)
  assert.equal(data(accepted).damp?.renovating_plaster_area, 9.6)
})

test('resin with an unaccepted top coat prices nothing', () => {
  const c = derive(survey([room({ work: { 'damp.floor_resin': on() } })]))
  assert.equal(c.rooms[0].work['damp.floor_resin'].values.resin_topcoat_area, 12)
  assert.equal(data(c).damp?.floor_treatment, 'resin_membrane')
  assert.equal(data(c).damp?.resin_topcoat_area, 0)
  assert.equal(lines(c)['damp/floor_resin:resin_topcoat_ep40'], undefined)
})

test('switched-off choices are written explicitly', () => {
  const c = survey([room({ issues: ['damp', 'condensation'] })])
  assert.equal(data(c).condensation?.extraction_needed, false)
  assert.equal(data(c).damp?.floor_treatment, 'none')
  assert.equal(data(c).damp?.wall_treatment, 'none')
  assert.equal(data(c).damp?.dpc_required, false)
})

test('an imported item that is switched off is no longer priced', () => {
  const imported = fromLegacy({}, [
    {
      id: 'r1',
      name: 'Hall',
      issues_identified: ['damp'],
      room_data: {
        damp: {
          wall_treatment: 'membrane',
          membrane_height: '1m',
          membrane_wall_lengths: [4],
          fillet_joint_length: 4,
          tanking_area: 9,
        },
      },
    } as never,
  ])
  assert.ok(lines(imported)['damp/wall_membrane:wall_membrane_1m'])
  const off = thaw(imported)
  off.rooms[0].work['damp.membrane'].on = false
  assert.equal(data(off).damp?.membrane_wall_lengths, undefined)
  assert.equal(data(off).damp?.fillet_joint_length, undefined)
  assert.equal(data(off).damp?.wall_treatment, 'none')
  assert.deepEqual(lines(off), {})

  // A stale value of an item that was off at import does not come back with it.
  const tanked = thaw(off)
  tanked.rooms[0].work['damp.tanking'] = on()
  assert.equal(data(tanked).damp?.tanking_area, undefined)
})

test('removing an issue removes its block', () => {
  const imported = fromLegacy({}, [
    { id: 'r1', name: 'Hall', issues_identified: ['damp'], room_data: { damp: { stud_wall_area: 3 } } } as never,
  ])
  const c = thaw(imported)
  c.rooms[0].issues = []
  assert.equal(data(c).damp, undefined)
})

test('two rooms keep their own membrane heights', () => {
  const work = (h: string, id: string) => ({ 'damp.membrane': on({ membrane_height: h }, [`${id}-w1`]) })
  const c = derive(survey([room({ work: work('1m', 'r1') }), room({ work: work('2m', 'r2') }, 'r2')]))
  assert.equal(lines(c)['damp/wall_membrane:wall_membrane_1m'], 4)
  assert.equal(lines(c)['damp/wall_membrane:wall_membrane_2m'], 8)
})

test('damp and timber in one room do not count radiators twice', () => {
  const r = room({ issues: ['damp', 'timber_decay'], work: { 'timber_decay.prep': on() } })
  r.walls[0] = { ...r.walls[0], affected: ['damp', 'timber_decay'], radiators: 1 }
  r.walls[1] = { ...r.walls[1], affected: ['timber_decay'], radiators: 2 }
  const c = derive(survey([r]))
  assert.equal(c.rooms[0].work['timber_decay.prep'].values.radiator_count, 2)
  const accepted = acceptSuggestion(c, { roomId: 'r1', itemId: 'timber_decay.prep', field: 'radiator_count' })
  assert.equal(data(accepted).damp?.walls.reduce((n, w) => n + w.radiator_count, 0), 1)
  assert.equal(data(accepted).timber_decay?.radiator_count, 2)
})

test('timber joists stay on when priced despite an unset flag', () => {
  const block = { timber_replacement_needed: false, wall_plate_lm: 3 }
  const imported = fromLegacy({}, [
    { id: 'r1', name: 'Hall', issues_identified: ['timber_decay'], room_data: { timber_decay: block } } as never,
  ])
  assert.ok(isItemActive(imported, { roomId: 'r1', itemId: 'timber_decay.joists' }))
  assert.deepEqual(data(imported).timber_decay, block)
})

test('loft hatch and PIV round trip from a native capture', () => {
  const c = survey([room({ issues: ['condensation'] })], {
    'property.piv': on({ piv_type: 'loft_heated', piv_unit_count: 1, core_hole_count: 3 }),
    'property.loft_hatch_new': on(),
  })
  const aw = toLegacy(c).survey_data.additional_works
  assert.equal(aw?.condensation_piv?.piv_recommended, true)
  assert.equal(aw?.condensation_piv?.core_hole_count, undefined, 'hidden field is not emitted')
  assert.equal(aw?.loft_hatch_new_required, true)
  assert.equal(aw?.loft_hatch_enlarge_required, false)
})

test('unknown item ids are preserved', () => {
  const c = survey([room({ work: { 'damp.from_the_future': on({ x: 1 }) } })])
  assert.deepEqual(derive(c).rooms[0].work['damp.from_the_future'], c.rooms[0].work['damp.from_the_future'])
  toLegacy(c)
})

test('non-finite numbers are rejected with their path', () => {
  const c = membrane()
  c.rooms[0].walls[0].length_m = NaN
  assert.throws(() => toLegacy(c), /capture\.rooms\[0\]\.walls\[0\]\.length_m/)
})

test('inputs are not mutated', () => {
  const c = freeze(derive(membrane()))
  toLegacy(c)
  runChecks(c, { photos: [] })
  const legacy = freeze(thaw(toLegacy(c)))
  toLegacy(freeze(fromLegacy(legacy.survey_data, legacy.rooms)))
})

// --- Checks: each block has a failing case and a passing case -------------------

const photos = [{ step: 'site_details', category: 'property_front' }]
function blocked(code: string, bad: CaptureV2, good: CaptureV2, goodPhotos = photos, badPhotos = photos) {
  const has = (c: CaptureV2, p: typeof photos) =>
    runChecks(freeze(c), { photos: p }).some((x) => x.severity === 'block' && x.id.split(':')[0] === code)
  assert.ok(has(bad, badPhotos), `${code} should block`)
  assert.ok(!has(good, goodPhotos), `${code} should pass`)
}
const found = () => room({ findings: { damp: { urgency: 'amber' } } })
const withWork = (work: CaptureRoom['work']) => survey([{ ...found(), work }])
const condensing = (work: CaptureRoom['work']) =>
  survey([room({ issues: ['condensation'], findings: { condensation: { urgency: 'amber' } }, work })])
const patched = (patch: (c: CaptureV2) => void) => {
  const c = survey([found()])
  patch(c)
  return c
}
const ok = () => survey([found()])

test('check: front photo', () => {
  blocked('front_photo', ok(), ok(), photos, [{ step: 'site_details', category: 'general' }])
})
test('check: issue without a finding', () => {
  blocked('no_finding', survey([room()]), ok())
})
test('check: travel', () => {
  blocked('travel', patched((c) => delete c.travel.distance_from_office), ok())
  blocked('travel', patched((c) => delete c.travel.num_men_travelling), ok())
})
test('check: required quantity and suggestion', () => {
  blocked(
    'required',
    derive(withWork({ 'damp.tanking': on({}, ['r1-w1']) })),
    withWork({ 'damp.tanking': on({ tanking_area: 5 }, ['r1-w1']) })
  )
})
test('check: active extraction needs a fan', () => {
  const fans = (n: number) => condensing({ 'condensation.extraction_fans': on({ trickle_boost_fan_count: n }) })
  blocked('required', fans(0), fans(1))
  blocked('min', fans(-1), fans(1))
})
test('check: affected wall needs a reading', () => {
  const wet = (readings: CaptureWall['readings']) =>
    patched((c) => {
      c.rooms[0].walls[0].affected = ['damp']
      c.rooms[0].walls[0].readings = readings
    })
  blocked('wall_reading', wet([]), wet([{ height_m: 0.3, value: 22 }]))
})
test('check: exclusive options', () => {
  const both = withWork({
    'damp.membrane': on({ membrane_height: '1m', membrane_wall_lengths: [4] }),
    'damp.tanking': on({ tanking_area: 4 }),
  })
  blocked('exclusive', both, withWork({ 'damp.tanking': on({ tanking_area: 4 }) }))
})
test('check: requires another item, and its value', () => {
  const hatch = (type?: string) =>
    survey([room({ issues: ['condensation'] })], {
      'property.loft_hatch_new': on(),
      ...(type ? { 'property.piv': on({ piv_type: type, piv_unit_count: 1 }) } : {}),
    })
  blocked('requires_item', hatch(), hatch('loft_heated'))
  blocked('requires_value', hatch('wall_mounted'), hatch('loft_unheated'))
})
test('check: at least one of', () => {
  blocked(
    'require_any',
    withWork({ 'damp.plastering': on() }),
    withWork({ 'damp.plastering': on({ skim_area: 2 }) })
  )
})
test('check: wall height', () => {
  const stud = (height?: number) => {
    const c = withWork({ 'damp.stud_wall': on({}, ['r1-w1']) })
    c.rooms[0].shape.height_m = height
    return c
  }
  blocked('height', stud(), stud(2.4))
  const paper = (height?: number) =>
    patched((c) => {
      c.rooms[0].shape.height_m = height
      c.rooms[0].walls[0] = {
        ...c.rooms[0].walls[0],
        affected: ['damp'],
        has_wallpaper: true,
        readings: [{ height_m: 0.3, value: 20 }],
      }
    })
  blocked('wall_height', paper(), paper(2.4))
})
test('check: non-finite number', () => {
  blocked('non_finite', patched((c) => (c.rooms[0].walls[0].length_m = Infinity)), ok())
})
test('check: warns when an item will not be charged', () => {
  const c = survey([room({ issues: ['condensation'] })], { 'property.drains': on({ aco_drain_length: 2 }) })
  assert.ok(runChecks(c, { photos }).some((x) => x.severity === 'warn' && x.itemId === 'property.drains'))
})

test('an unanswered DPC type still emits length and thickness (the mapping prices it as traditional)', () => {
  const c = survey([room({ work: { 'damp.dpc': on({ dpc_wall_length: 7, dpc_wall_thickness_m: 0.33 }) } })])
  const damp = toLegacy(c).rooms[0].room_data.damp!
  assert.equal(damp.dpc_wall_length, 7)
  assert.equal(damp.dpc_wall_thickness_m, 0.33)
})
test('plan: one element per wall, no measurement in the customer variant, no unpriced joint', () => {
  const extra = room()
  extra.walls = [...extra.walls, { ...extra.walls[0], id: 'r1-w5', label: '<b>&"\' 2.4m bay', length_m: 1.5 }]
  extra.walls[0] = { ...extra.walls[0], affected: ['damp'] }
  extra.name = 'Bedroom 2 mezzanine 3.5 m x 4m'
  extra.work = { 'damp.membrane': { ...on({ membrane_height: '1.2m' }), wall_ids: ['r1-w1'] } }
  const count = (svg: string) => (svg.match(/class="wall[" ]/g) ?? []).length
  for (const target of [extra, applyDerivations(survey([extra, room({}, 'r2')])).capture]) {
    const walls = 'rooms' in target ? 9 : 5
    const internal = renderPlanSvg(target)
    const customer = renderPlanSvg(target, { variant: 'customer' })
    assert.equal(count(internal), walls)
    assert.equal(count(customer), walls)
    assert.match(internal, /\d\s*m/i) // control: the pattern does find measurements
    assert.doesNotMatch(customer, /\d\s*m/i)
    assert.ok(customer.includes('Wall membrane') && !customer.includes('fillet joint'))
    svgs.push(internal, customer)
  }
})

let failed = 0
for (const [name, fn] of tests) {
  try {
    fn()
  } catch (err) {
    failed++
    console.log(`FAIL ${name}\n  ${(err as Error).message.split('\n').slice(0, 12).join('\n  ')}`)
  }
}
if (process.argv.includes('--print-svg')) console.log(JSON.stringify(svgs))
console.log(`${tests.length - failed}/${tests.length} fixtures pass`)
process.exit(failed ? 1 : 0)
