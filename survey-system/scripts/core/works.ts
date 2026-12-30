/**
 * The work list: views, edits and the plain-English summary.
 *   npx tsx scripts/core/works.ts
 */
import assert from 'node:assert/strict'
import {
  acceptSuggestion,
  applyDerivations,
  CATALOGUE,
  describeValue,
  describeWorks,
  itemsForIssue,
  propertyItems,
  removeWall,
  restoreValue,
  runChecks,
  setItemWalls,
  setRoomShape,
  setWorkValue,
  switchItem,
  toLegacy,
  worksView,
  type CaptureRoom,
  type CaptureV2,
} from '../../src/lib/survey-core'
import type { IssueType } from '../../src/types/survey-wizard.types'

let n = 0
const newId = () => `id-${++n}`
const freeze = <T>(v: T): T => {
  if (v && typeof v === 'object') Object.values(v).forEach(freeze)
  return Object.freeze(v)
}

function room(id: string, name: string, issues: IssueType[]): CaptureRoom {
  const bare: CaptureRoom = {
    id, name, floor_level: 'ground', shape: {}, walls: [], issues, findings: {}, work: {},
  }
  return setRoomShape(bare, { length_m: 4, width_m: 3.2, height_m: 2.4 }, () => `${id}-${newId()}`)
}
const capture = (...rooms: CaptureRoom[]): CaptureV2 =>
  freeze({
    version: 2,
    site: {
      inspection_date: '2026-01-01', weather: 'dry', temperature_c: 8, property_type: 'terraced',
      construction_type: 'solid_brick', approx_build_year: '1920-1939',
    },
    external: { building_defects_found: false, building_defects: [] } as any,
    rooms,
    property_works: {},
    proposal_items: [],
    limitations: [],
    travel: { distance_from_office: 5, num_men_travelling: 2 },
  })

const on = (c: CaptureV2, roomId: string | undefined, itemId: string) =>
  freeze(switchItem(c, { roomId, itemId }, true).capture)
const off = (c: CaptureV2, roomId: string | undefined, itemId: string) =>
  freeze(switchItem(c, { roomId, itemId }, false).capture)
const view = (c: CaptureV2, roomId: string | undefined, itemId: string) =>
  worksView(c, roomId).find((v) => v.item.id === itemId)!
const fieldOf = (c: CaptureV2, roomId: string | undefined, itemId: string, field: string) =>
  view(c, roomId, itemId).fields.find((f) => f.field.field === field)!
const damp = (c: CaptureV2, i = 0): any => (toLegacy(c).rooms[i].room_data as any).damp ?? {}
const wallsOf = (c: CaptureV2, ...labels: string[]) =>
  c.rooms[0].walls.filter((w) => labels.includes(w.label)).map((w) => w.id)

function membraneOnTwoWalls(): CaptureV2 {
  let c = on(capture(room('a', 'Lounge', ['damp'])), 'a', 'damp.membrane')
  c = setItemWalls(c, { roomId: 'a', itemId: 'damp.membrane' }, wallsOf(c, 'Front', 'Left'))
  return freeze(setWorkValue(c, { roomId: 'a', itemId: 'damp.membrane', field: 'membrane_height' }, '1m'))
}

const lengths = { roomId: 'a', itemId: 'damp.membrane', field: 'membrane_wall_lengths' }

const tests: [string, () => void][] = [
  ['off drops the item from toLegacy and keeps its values; on restores them', () => {
    const a = membraneOnTwoWalls()
    const b = off(a, 'a', 'damp.membrane')
    assert.equal(damp(b).membrane_height, undefined)
    assert.equal(damp(b).membrane_wall_lengths, undefined)
    assert.equal(b.rooms[0].work['damp.membrane'].values.membrane_height, '1m')
    assert.deepEqual([view(b, 'a', 'damp.membrane').active, view(b, 'a', 'damp.membrane').kept], [false, true])
    assert.equal(view(b, 'a', 'damp.tanking').kept, false)
    assert.deepEqual(damp(on(b, 'a', 'damp.membrane')), damp(a))
  }],
  ['exclusive options switch each other off and are named', () => {
    for (const [issue, first, second] of [
      ['damp', 'damp.membrane', 'damp.tanking'],
      ['condensation', 'condensation.extraction_fans', 'condensation.passive_vents'],
    ] as [IssueType, string, string][]) {
      let c = capture(room('a', 'Lounge', [issue]))
      for (const [from, to] of [[first, second], [second, first]]) {
        c = on(c, 'a', from)
        const out = switchItem(c, { roomId: 'a', itemId: to }, true)
        assert.deepEqual(out.switchedOff, [CATALOGUE.find((i) => i.id === from)!.label])
        assert.deepEqual([view(out.capture, 'a', from).active, view(out.capture, 'a', to).active], [false, true])
        c = out.capture
      }
    }
  }],
  ['a suggestion is not costed and warns until accepted', () => {
    let c = on(capture(room('a', 'Lounge', ['damp'])), 'a', 'damp.tanking')
    assert.deepEqual(view(c, 'a', 'damp.tanking').suggestedWallIds, [])
    c = setItemWalls(c, { roomId: 'a', itemId: 'damp.tanking' }, wallsOf(c, 'Front'))
    const ref = { roomId: 'a', itemId: 'damp.tanking', field: 'tanking_area' }
    assert.equal(fieldOf(c, 'a', 'damp.tanking', 'tanking_area').state, 'suggested')
    assert.equal(damp(c).tanking_area, undefined)
    const warns = (x: CaptureV2) =>
      runChecks(x, { photos: [] }).filter((k) => k.severity === 'warn' && k.field === 'tanking_area').length
    assert.equal(warns(c), 1)
    const done = acceptSuggestion(c, ref)
    assert.equal(damp(done).tanking_area, 9.6)
    assert.equal(warns(done), 0)
    assert.equal(fieldOf(done, 'a', 'damp.tanking', 'tanking_area').state, 'accepted')
  }],
  ['affected walls are suggested until walls are chosen', () => {
    const r = room('a', 'Lounge', ['damp'])
    r.walls[1].affected = ['damp', 'woodworm']
    const c = capture(r)
    assert.deepEqual(view(c, 'a', 'damp.membrane').suggestedWallIds, [r.walls[1].id])
    assert.deepEqual(view(membraneOnTwoWalls(), 'a', 'damp.membrane').suggestedWallIds, [])
  }],
  ['override holds through a geometry change; restore recalculates', () => {
    const a = membraneOnTwoWalls()
    assert.equal(fieldOf(a, 'a', 'damp.membrane', 'membrane_wall_lengths').state, 'calculated')
    const b = setWorkValue(a, lengths, [9])
    const c = applyDerivations({ ...b, rooms: [setRoomShape(b.rooms[0], { length_m: 5, width_m: 3.2, height_m: 2.4 }, newId)] }).capture
    const f = fieldOf(c, 'a', 'damp.membrane', 'membrane_wall_lengths')
    assert.deepEqual([f.state, f.value, f.derived], ['changed', [9], [5, 3.2]])
    for (const back of [restoreValue(c, lengths), setWorkValue(c, lengths, undefined)]) {
      const g = fieldOf(back, 'a', 'damp.membrane', 'membrane_wall_lengths')
      assert.deepEqual([g.state, g.value], ['calculated', [5, 3.2]])
    }
    let t = on(a, 'a', 'damp.tanking')
    t = setItemWalls(t, { roomId: 'a', itemId: 'damp.tanking' }, wallsOf(t, 'Front'))
    const area = { roomId: 'a', itemId: 'damp.tanking', field: 'tanking_area' }
    t = restoreValue(setWorkValue(t, area, 2), area)
    assert.equal(fieldOf(t, 'a', 'damp.tanking', 'tanking_area').state, 'suggested')
  }],
  ['removing a wall drops it from the item and recalculates', () => {
    const a = membraneOnTwoWalls()
    const [left] = wallsOf(a, 'Left')
    const b = applyDerivations({ ...a, rooms: [removeWall(a.rooms[0], left)] }).capture
    assert.deepEqual(view(b, 'a', 'damp.membrane').wallIds, wallsOf(a, 'Front'))
    assert.deepEqual(damp(b).membrane_wall_lengths, [4])
  }],
  ['property items appear once, never under a room', () => {
    let c = capture(room('a', 'Lounge', ['damp']), room('b', 'Study', ['damp']))
    assert.deepEqual(worksView(c).map((v) => v.item.id), propertyItems().filter((i) => !i.companionOf && !i.activeWhenFinding).map((i) => i.id))
    for (const id of ['a', 'b']) assert.ok(worksView(c, id).every((v) => v.item.issue !== 'property'))
    c = on(c, undefined, worksView(c)[0].item.id)
    assert.deepEqual(describeWorks(c).map((g) => [g.title, g.roomId]), [['Whole property', undefined]])
  }],
  ['timber and woodworm fields of the same name stay in their own blocks', () => {
    const fieldsOf = (issue: IssueType) =>
      itemsForIssue(issue).flatMap((i) => i.fields.filter((f) => f.kind === 'number').map((f) => ({ item: i, field: f.field })))
    const shared = fieldsOf('timber_decay').filter((t) => fieldsOf('woodworm').some((w) => w.field === t.field))
    assert.ok(shared.some((s) => s.field === 'timber_floor_strip_area'))
    let c = capture(room('a', 'Lounge', ['timber_decay', 'woodworm']))
    const want: [string, string, number][] = []
    shared.forEach(({ field }, i) => {
      for (const [issue, value] of [['timber_decay', 100 + i], ['woodworm', 200 + i]] as const) {
        const item = fieldsOf(issue).find((x) => x.field === field)!.item
        c = on(c, 'a', item.id)
        c = setWorkValue(c, { roomId: 'a', itemId: item.id, field }, value)
        want.push([issue, field, value])
      }
    })
    const data = toLegacy(c).rooms[0].room_data as any
    for (const [issue, field, value] of want) assert.equal(data[issue][field], value, `${issue}.${field}`)
  }],
  ['every item of every issue is listed; follow-ups once active', () => {
    for (const issue of ['damp', 'condensation', 'timber_decay', 'woodworm'] as IssueType[]) {
      const items = itemsForIssue(issue)
      const r = room('a', 'Lounge', [issue])
      let c = capture(r)
      const listed = () => worksView(c, 'a').map((v) => v.item.id)
      assert.deepEqual(listed(), items.filter((i) => !i.companionOf && !i.activeWhenFinding).map((i) => i.id))
      for (const i of items) {
        const when = i.activeWhenFinding
        if (when) c = { ...c, rooms: [{ ...c.rooms[0], findings: { [issue]: { [when.field]: when.equals } } }] }
      }
      // Exclusive options cannot all be on, so look after each switch.
      const seen = new Set(listed())
      for (const i of items) {
        c = on(c, 'a', i.id)
        listed().forEach((id) => seen.add(id))
      }
      assert.deepEqual(items.map((i) => i.id).filter((id) => !seen.has(id)), [])
    }
  }],
  ['a small damp room in words', () => {
    const c = membraneOnTwoWalls()
    const lines = describeWorks(c)[0].lines
    assert.deepEqual(lines[0], {
      itemId: 'damp.membrane', label: 'Wall membrane', detail: 'Front and Left walls · 1 m high · 7.2 m long', suggested: false,
    })
    assert.deepEqual(lines[1], {
      itemId: 'damp.wall_floor_joint', label: 'Wall/floor fillet joint', detail: 'Front and Left walls', suggested: true,
    })
    const changed = describeWorks(setWorkValue(c, lengths, [3]))[0].lines[0].detail
    assert.throws(() => assert.equal(changed, lines[0].detail)) // control
    assert.equal(changed, 'Front and Left walls · 1 m high · 3 m long')
  }],
  ['one quantity in words', () => {
    const f = (itemId: string, field: string) =>
      CATALOGUE.find((i) => i.id === itemId)!.fields.find((x) => x.field === field)!
    assert.equal(describeValue(f('damp.tanking', 'tanking_area'), 8.456), '8.46 m²')
    assert.equal(describeValue(f('damp.membrane', 'membrane_wall_lengths'), [4, 3.2]), '4 m, 3.2 m')
    assert.equal(describeValue(f('condensation.passive_vents', 'core_hole_required'), false), 'No')
    assert.equal(
      describeValue(f('timber_decay.joists', 'joist_entries'), [{ size: '6x2', quantity: 6, length: 3 }]),
      '6 × 6x2" (150×50mm) at 3 m'
    )
    const duct = propertyItems().flatMap((i) => i.fields).find((x) => x.kind === 'ducting')!
    assert.equal(describeValue(duct, [{ type: 'duct_elbow', count: 2 }]), '2 × Round elbow')
  }],
  ['a survey with no rooms is blocked', () => {
    const ids = (c: CaptureV2) => runChecks(c, { photos: [] }).map((k) => k.id)
    assert.ok(ids(capture()).includes('no_rooms'))
    assert.ok(!ids(capture(room('a', 'Lounge', []))).includes('no_rooms'))
  }],
]

let failed = 0
for (const [name, fn] of tests) {
  try {
    fn()
    console.log(`PASS  ${name}`)
  } catch (e) {
    failed++
    console.log(`FAIL  ${name}\n      ${(e as Error).message.slice(0, 600)}`)
  }
}
console.log(`${tests.length - failed}/${tests.length} passed`)
process.exit(failed ? 1 : 0)
