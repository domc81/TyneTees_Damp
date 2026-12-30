/**
 * Suggested changes: validation, applying, wording and the text sent to the model.
 *   npx tsx scripts/core/proposals.ts
 */
import assert from 'node:assert/strict'
import * as fs from 'fs'
import * as path from 'path'
import {
  applyProposal,
  CATALOGUE,
  checkProposals,
  describeProposal,
  extractContext,
  fieldRange,
  FINDINGS,
  fromLegacy,
  getItem,
  reviewSummary,
  setRoomShape,
  setWorkValue,
  switchItem,
  toLegacy,
  worksView,
  type CaptureRoom,
  type CaptureV2,
  type FindingField,
  type Proposal,
  type WorkField,
} from '../../src/lib/survey-core'
import type { IssueType } from '../../src/types/survey-wizard.types'

let n = 0
const newId = () => `id-${++n}`
const freeze = <T>(v: T): T => {
  if (v && typeof v === 'object') Object.values(v).forEach(freeze)
  return Object.freeze(v)
}
const ALL: IssueType[] = ['damp', 'condensation', 'timber_decay', 'woodworm']

function room(id: string, name: string, issues: IssueType[]): CaptureRoom {
  const bare: CaptureRoom = {
    id, name, floor_level: 'ground', shape: {}, walls: [], issues, findings: {}, work: {},
  }
  return setRoomShape(bare, { length_m: 4.2, width_m: 3.6, height_m: 2.4 }, () => `${id}-${newId()}`)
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

const lounge = () => capture(room('a', 'Lounge', []))
const front = (c: CaptureV2) => c.rooms[0].walls.find((w) => w.label === 'Front')!.id

const SAID =
  "Front wall of the lounge, readings twenty-eight at skirting level dropping to fourteen at a metre, salts visible, I'd inject and membrane to one point two."

function fixed(c: CaptureV2): any[] {
  const wallId = front(c)
  return [
    { kind: 'reading', roomId: 'a', wallId, height_m: 0.1, value: 28, quote: 'twenty-eight at skirting level' },
    { kind: 'reading', roomId: 'a', wallId, height_m: 1, value: 14, quote: 'fourteen at a metre' },
    { kind: 'wall_issue', roomId: 'a', wallId, issue: 'damp', quote: 'Front wall of the lounge' },
    { kind: 'work', roomId: 'a', itemId: 'damp.dpc', wallIds: [wallId], values: { dpc_type: 'traditional' }, quote: "I'd inject" },
    { kind: 'work', roomId: 'a', itemId: 'damp.membrane', wallIds: [wallId], values: { membrane_height: '1.2m' }, quote: 'membrane to one point two' },
  ]
}

const applyAll = (c: CaptureV2, proposals: Proposal[]) =>
  proposals.reduce((acc, p) => {
    const next = applyProposal(acc, p)
    assert.ok(next, `could not apply ${JSON.stringify(p)}`)
    return freeze(next)
  }, c)

/** Must-fail control: exactly this one is refused, with this reason. */
function refused(c: CaptureV2, raw: unknown, reason: RegExp, roomId: string | null = 'a', said?: string) {
  const out = checkProposals(c, roomId ?? undefined, [raw], said)
  assert.equal(out.proposals.length, 0, `accepted ${JSON.stringify(raw)}`)
  assert.match(out.rejected[0].reason, reason)
}

function sample(f: WorkField | FindingField): any {
  const { min, max } = fieldRange(f)
  const first = f.options?.find((o) => !f.unsupportedOptions?.some((u) => u.value === o.value))?.value
  switch (f.kind) {
    case 'number':
      return Math.min(max, Math.max(min, 1.5))
    case 'count':
      return Math.max(min, 2)
    case 'choice':
      return first
    case 'multi':
      return [first]
    case 'boolean':
      return true
    case 'lengths':
      return [1.5]
    case 'joists':
      return [{ size: first, quantity: 2, length: 3 }]
    case 'ducting':
      return [{ type: first, count: 2 }]
  }
}

const work = (itemId: string, values: object, extra: object = {}) => ({
  kind: 'work', itemId, values, quote: 'x', ...extra,
})

const tests: [string, () => void][] = [
  ['control: made-up field keys, items, findings and kinds are refused', () => {
    const c = lounge()
    refused(c, work('damp.membrane', { membrane_height: '1m', price_override: 0 }), /unknown field/)
    refused(c, work('admin.discount', {}), /unknown work item/)
    refused(c, work('damp.membrane', { dpc_type: 'traditional' }), /unknown field/)
    refused(c, { kind: 'finding', issue: 'damp', field: 'salts', value: true }, /unknown field/)
    refused(c, { kind: 'finding', issue: 'rats', field: 'urgency', value: 'red' }, /unknown issue/)
    refused(c, { kind: 'delete_room' }, /unknown kind/)
  }],
  ['control: wrong room, wrong wall, wrong level, inactive companion', () => {
    const c = capture(room('a', 'Lounge', []), room('b', 'Kitchen', []))
    const other = c.rooms[1].walls[0].id
    refused(c, { kind: 'reading', wallId: other, height_m: 0.1, value: 20 }, /unknown wall/)
    refused(c, work('damp.membrane', {}, { wallIds: [front(c), 'nope'] }), /unknown wall/)
    refused(c, { kind: 'reading', roomId: 'b', wallId: other, height_m: 0.1, value: 20 }, /another room/)
    refused(c, work('property.skips', { skip_count: 1 }), /wrong level/)
    refused(c, work('damp.membrane', {}), /wrong level/, null)
    refused(c, work('damp.wall_floor_joint', { fillet_joint_length: 2 }), /alongside/)
    refused(c, { kind: 'reading', wallId: 'w', height_m: 0.1, value: 20 }, /needs a room/, null)
  }],
  ['control: numbers out of range and wrong types', () => {
    const c = lounge()
    refused(c, work('damp.dpc', { dpc_wall_thickness_m: 330 }), /out of range/)
    refused(c, work('damp.membrane', { overtape_height: 1200 }), /out of range/)
    refused(c, work('damp.membrane', { membrane_wall_lengths: [4200] }), /out of range/)
    refused(c, work('damp.membrane', { membrane_height: '3m' }), /choices/)
    refused(c, work('damp.membrane', { difficulty_hours: '2' }), /not a number/)
    refused(c, { kind: 'reading', wallId: front(c), height_m: 3, value: 20 }, /out of range/)
    refused(c, { kind: 'reading', wallId: front(c), height_m: 1, value: 128 }, /out of range/)
    refused(c, { kind: 'reading', wallId: front(c), height_m: 1, value: NaN }, /not a number/)
  }],
  ['control: quote must be in the transcript', () => {
    const c = lounge()
    const p = { kind: 'reading', wallId: front(c), height_m: 0.1, value: 28 }
    refused(c, { ...p, quote: 'twenty nine at skirting' }, /quote/, 'a', SAID)
    refused(c, { ...p, quote: '' }, /quote/, 'a', SAID)
    refused(c, { ...p, quote: 'eight at skirt' }, /quote/, 'a', SAID)
    assert.equal(checkProposals(c, 'a', [{ ...p, quote: 'Twenty eight, at skirting level' }], SAID).proposals.length, 1)
  }],
  ['control: __proto__ and junk neither pollute nor throw', () => {
    const c = lounge()
    refused(c, JSON.parse('{"kind":"work","itemId":"damp.membrane","values":{"__proto__":{"polluted":true}}}'), /unknown field/)
    refused(c, JSON.parse('{"kind":"work","itemId":"damp.membrane","values":{"constructor":1}}'), /unknown field/)
    refused(c, JSON.parse('{"kind":"finding","issue":"__proto__","field":"x","value":1}'), /unknown issue/)
    const top = JSON.parse(`{"kind":"reading","wallId":"${front(c)}","height_m":0.1,"value":20,"__proto__":{"polluted":true}}`)
    const out = checkProposals(c, 'a', [top])
    assert.equal((out.proposals[0] as any).polluted, undefined)
    assert.equal(({} as any).polluted, undefined)
    const junk = [null, 1, 'x', [], {}, { kind: 'work', values: 5 }, { kind: 'work', itemId: 'damp.membrane', wallIds: 'all' },
      work('damp.joists', { joist_entries: [null] }), { kind: 'note', text: '  ' }, { kind: 'note', text: 'x'.repeat(4001) }]
    assert.equal(checkProposals(c, 'a', junk).proposals.length, 0)
    assert.equal(checkProposals(c, 'a', 'nonsense' as any).proposals.length, 0)
    assert.equal(checkProposals(c, 'gone', [top]).proposals.length, 0)
  }],
  ['control: duplicates and things already recorded are dropped; at most 25', () => {
    const c = lounge()
    const p = { kind: 'reading', wallId: front(c), height_m: 0.1, value: 28, quote: 'a' }
    const out = checkProposals(c, 'a', [p, { ...p, quote: 'b' }])
    assert.equal(out.proposals.length, 1)
    assert.equal(out.rejected[0].reason, 'duplicate')
    const after = applyAll(c, checkProposals(c, 'a', fixed(c)).proposals)
    for (const raw of fixed(c)) refused(after, raw, /already recorded/)
    for (const p2 of checkProposals(c, 'a', fixed(c)).proposals) assert.equal(applyProposal(after, p2), after)
    const many = Array.from({ length: 30 }, (_, i) => ({ kind: 'note', text: `note ${i}` }))
    assert.equal(checkProposals(c, 'a', many).proposals.length, 25)
  }],
  ['the lounge example: nothing changes until applied, then it is costed as said', () => {
    const c = lounge()
    const before = JSON.stringify([c, toLegacy(c)])
    const { proposals, rejected } = checkProposals(c, 'a', fixed(c), SAID)
    assert.deepEqual(rejected, [])
    proposals.forEach((p) => describeProposal(c, p))
    extractContext(c, 'a', SAID)
    assert.equal(JSON.stringify([c, toLegacy(c)]), before)

    const after = applyAll(c, proposals)
    assert.equal(JSON.stringify([c, toLegacy(c)]), before)
    assert.deepEqual(after.rooms[0].walls[0].readings.map((r) => [r.value, r.source]), [[28, 'ai'], [14, 'ai']])
    assert.equal(after.rooms[0].work['damp.membrane'].source.membrane_height, 'ai')
    assert.equal(after.rooms[0].work['damp.dpc'].source.dpc_type, 'ai')
    assert.equal(after.rooms[0].work['damp.membrane'].source.membrane_wall_lengths, 'calculated')
    assert.equal(after.rooms[0].ai?.[`wall:${front(c)}:damp`], true)
    const legacy: any = toLegacy(after)
    const damp = legacy.rooms[0].room_data.damp
    assert.equal(damp.membrane_height, '1.2m')
    assert.equal(damp.dpc_required, true)
    assert.equal(damp.walls[0].moisture_readings.length, 2)
    assert.doesNotMatch(JSON.stringify(legacy), /"(source|ai)":/)

    const heightOf = (v: CaptureV2) =>
      worksView(v, 'a').find((w) => w.item.id === 'damp.membrane')!.fields.find((f) => f.field.field === 'membrane_height')!
    assert.equal(heightOf(after).ai, true)
    const edited = setWorkValue(after, { roomId: 'a', itemId: 'damp.membrane', field: 'membrane_height' }, '2m')
    assert.equal(heightOf(edited).ai, undefined)
  }],
  ['findings, notes, replaced work and removed walls', () => {
    let c = lounge()
    c = freeze(switchItem({ ...c, rooms: [{ ...c.rooms[0], issues: ['damp'] }] }, { roomId: 'a', itemId: 'damp.tanking' }, true).capture)
    const membrane = checkProposals(c, 'a', [work('damp.membrane', { membrane_height: '1m' })]).proposals[0]
    assert.match(describeProposal(c, membrane).replaces!, /Switches off tanking/)
    assert.equal(applyProposal(c, membrane)!.rooms[0].work['damp.tanking'].on, false)

    const finding = checkProposals(c, 'a', [{ kind: 'finding', issue: 'damp', field: 'urgency', value: 'red' }]).proposals[0]
    const red = applyProposal(c, finding)!
    assert.equal(red.rooms[0].ai?.['finding:damp.urgency'], 'red')
    const amber = checkProposals(red, 'a', [{ ...finding, value: 'amber' }]).proposals[0]
    assert.match(describeProposal(red, amber).replaces!, /Now: Red/)

    const note = checkProposals(c, 'a', [{ kind: 'note', text: 'Salts visible.' }]).proposals[0]
    assert.equal(applyProposal(c, note)!.rooms[0].notes, 'Salts visible.')
    const comment = checkProposals(c, undefined, [{ kind: 'note', text: 'Dog in garden.' }]).proposals[0]
    assert.equal(applyProposal(c, comment)!.comments, 'Dog in garden.')

    const reading = checkProposals(c, 'a', [{ kind: 'reading', wallId: front(c), height_m: 0.1, value: 20 }]).proposals[0]
    const gone = { ...c, rooms: [{ ...c.rooms[0], walls: c.rooms[0].walls.slice(1) }] }
    assert.equal(applyProposal(gone, reading), null)
    assert.equal(applyProposal({ ...c, rooms: [] }, reading), null)
    assert.ok(describeProposal(gone, reading).overline)
  }],
  ['every catalogue item and finding can be suggested and applied', () => {
    const check = (c: CaptureV2, roomId: string | undefined, raw: any) => {
      const { proposals, rejected } = checkProposals(c, roomId, [raw])
      assert.equal(proposals.length, 1, `${JSON.stringify(raw)}: ${rejected[0]?.reason}`)
      const text = describeProposal(c, proposals[0])
      assert.ok(text.overline && text.title)
      const next = applyProposal(c, proposals[0])
      assert.ok(next, JSON.stringify(raw))
      return next
    }
    for (const item of CATALOGUE) {
      const roomId = item.issue === 'property' ? undefined : 'a'
      let c = capture(room('a', 'Lounge', [...ALL]))
      if (item.companionOf) {
        c = switchItem(c, { roomId, itemId: item.companionOf[0] }, true).capture
      }
      const when = item.activeWhenFinding
      if (when) {
        const issue = ALL.find((i) => FINDINGS[i].some((f) => f.field === when.field))!
        c = { ...c, rooms: [{ ...c.rooms[0], findings: { [issue]: { [when.field]: when.equals } } }] }
      }
      const values = Object.fromEntries(item.fields.map((f) => [f.field, sample(f)]))
      const after = check(freeze(c), roomId, work(item.id, values, roomId ? { wallIds: [front(c)] } : {}))
      const state = (roomId ? after.rooms[0].work : after.property_works)[item.id]
      for (const f of item.fields) {
        assert.deepEqual(state.values[f.field], values[f.field], `${item.id}.${f.field}`)
        assert.ok(['ai', 'calculated'].includes(state.source[f.field]), `${item.id}.${f.field} ${state.source[f.field]}`)
      }
    }
    for (const issue of ALL) {
      for (const f of FINDINGS[issue]) {
        const after = check(lounge(), 'a', { kind: 'finding', issue, field: f.field, value: sample(f) })
        assert.deepEqual(after.rooms[0].findings[issue]?.[f.field], sample(f))
        assert.deepEqual(after.rooms[0].ai?.[`finding:${issue}.${f.field}`], sample(f))
      }
    }
  }],
  ['no quantity in any parity scenario falls outside the limits', () => {
    const dir = path.resolve(__dirname, '../../../parity/scenarios')
    let seen = 0
    for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.json'))) {
      const s = JSON.parse(fs.readFileSync(path.join(dir, file), 'utf8'))
      const rows = s.wizard.rooms.map((r: any, i: number) => ({
        id: `r${i}`, name: r.name, room_type: 'other', floor_level: 'ground', display_order: i,
        issues_identified: r.issues, room_data: r,
      }))
      const c = fromLegacy({ additional_works: s.wizard.additional_works } as any, rows)
      for (const states of [c.property_works, ...c.rooms.map((r) => r.work)]) {
        for (const [id, state] of Object.entries(states)) {
          for (const f of getItem(id)!.fields) {
            const value: any = state.values[f.field]
            if (value === undefined || !['number', 'count', 'lengths', 'joists', 'ducting'].includes(f.kind)) continue
            const inside = (v: number, range = fieldRange(f)) => {
              seen++
              assert.ok(v >= 0 && v <= range.max, `${file} ${id}.${f.field} = ${v}`)
            }
            if (f.kind === 'lengths') value.forEach((v: number) => inside(v, fieldRange({ ...f, kind: 'number' })))
            else if (f.kind === 'joists') {
              value.forEach((j: any) => (inside(j.quantity), inside(j.length, fieldRange({ ...f, kind: 'number', unit: 'm' }))))
            } else if (f.kind === 'ducting') value.forEach((d: any) => inside(d.count))
            else inside(value)
          }
        }
      }
    }
    assert.ok(seen > 50, `only ${seen} quantities checked`)
  }],
  ['text for the model is compact and carries no customer details', () => {
    const c = lounge()
    const after = applyAll(c, checkProposals(c, 'a', fixed(c)).proposals)
    const damp = extractContext(after, 'a', SAID)
    const all = extractContext(c, 'a', 'have a look')
    assert.match(damp, /damp\.membrane/)
    assert.doesNotMatch(damp, /woodworm\./)
    for (const prefix of ['damp.', 'condensation.', 'timber_decay.', 'woodworm.']) assert.ok(all.includes(prefix), prefix)
    assert.doesNotMatch(all, /property\./)
    assert.match(extractContext(c, undefined, 'two skips'), /property\.skips/)
    const summary = reviewSummary(after)
    assert.match(summary, /28% at 0\.1 m/)
    assert.match(summary, /Work: Wall membrane/)
    console.log(`  extractContext: damp only ${damp.length} chars, all four issues ${all.length} chars, review ${summary.length} chars`)
  }],
]

let failed = 0
for (const [name, run] of tests) {
  try {
    run()
    console.log(`PASS ${name}`)
  } catch (err) {
    failed++
    console.log(`FAIL ${name}\n  ${err instanceof Error ? err.message : err}`)
  }
}
console.log(`${tests.length - failed}/${tests.length} passed`)
if (failed) process.exit(1)
