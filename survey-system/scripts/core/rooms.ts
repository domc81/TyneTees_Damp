/**
 * Room editing and plan geometry.
 *   npx tsx scripts/core/rooms.ts
 */
import assert from 'node:assert/strict'
import {
  addWall,
  planGeometry,
  removeWall,
  renderPlanSvg,
  restoreSide,
  setRoomShape,
  updateWall,
  wallSide,
  type CaptureRoom,
} from '../../src/lib/survey-core'

let n = 0
const id = () => `id-${++n}`
const freeze = <T>(v: T): T => {
  if (v && typeof v === 'object') Object.values(v).forEach(freeze)
  return Object.freeze(v)
}
const empty: CaptureRoom = freeze({
  id: 'r', name: 'Lounge', floor_level: 'ground', shape: {}, walls: [], issues: [], findings: {}, work: {},
})
// Every input is frozen, so any mutation throws.
const shape = (room: CaptureRoom, length_m?: number, width_m?: number) =>
  freeze(setRoomShape(room, { length_m, width_m }, id))
const lengths = (r: CaptureRoom) => r.walls.map((w) => w.length_m)
const ids = (r: CaptureRoom) => r.walls.map((w) => w.id)
const imported = (values: number[], s: CaptureRoom['shape'] = {}): CaptureRoom =>
  freeze({
    ...empty,
    shape: s,
    walls: values.map((length_m, i) => ({
      id: `w${i}`, label: '', length_m, affected: [], has_wallpaper: false, radiators: 0, sockets: 0, readings: [],
    })),
  })

const tests: [string, () => void][] = [
  ['walls appear once both dimensions are known', () => {
    assert.equal(shape(empty, 4).walls.length, 0)
    const r = shape(shape(empty, 4), 4, 3)
    assert.deepEqual(r.walls.map((w) => [w.label, w.side, w.length_m]), [
      ['Front', 'front', 4], ['Right', 'right', 3], ['Rear', 'rear', 4], ['Left', 'left', 3],
    ])
  }],
  ['shape edits keep ids and follow; an edited wall is left alone', () => {
    const a = shape(empty, 4, 3)
    const b = shape(a, 5, 3)
    assert.deepEqual([ids(b), lengths(b)], [ids(a), [5, 3, 5, 3]])
    const edited = freeze(updateWall(b, b.walls[2].id, { length_m: 4.4, sockets: 2 }))
    const c = shape(edited, 6, 3.5)
    assert.deepEqual([ids(c), lengths(c), c.walls[2].sockets], [ids(a), [6, 3.5, 4.4, 3.5], 2])
  }],
  ['a cleared dimension keeps the walls, which follow again', () => {
    const a = shape(empty, 4, 3)
    const cleared = shape(a, undefined, 3)
    assert.deepEqual(lengths(cleared), [4, 3, 4, 3])
    const b = shape(cleared, 5, 3)
    assert.deepEqual([ids(b), lengths(b), b.shape.cleared], [ids(a), [5, 3, 5, 3], undefined])
  }],
  ['remove, restore; a removed wall is never recreated', () => {
    let r = shape(empty, 4, 3)
    r = freeze({ ...r, work: { x: { on: true, wall_ids: [r.walls[0].id, r.walls[1].id], values: {}, source: {} } } })
    const gone = r.walls[1].id
    const less = freeze(removeWall(r, gone))
    assert.deepEqual(less.work.x.wall_ids, [r.walls[0].id])
    assert.deepEqual(planGeometry(less, { width: 400, height: 400 }).open.map((o) => o.side), ['right'])
    assert.match(renderPlanSvg(less), /class="open-side" data-side="right"/)
    assert.equal(shape(less, 5, 4).walls.length, 3)
    const none = less.walls.reduce((room, w) => freeze(removeWall(room, w.id)), less)
    assert.equal(shape(none, 6, 5).walls.length, 0)
    const back = restoreSide(less, 'right', id)
    assert.deepEqual([back.walls[3].side, back.walls[3].length_m, back.walls[3].id !== gone], ['right', 3, true])
    assert.equal(restoreSide(back, 'right', id), back)
  }],
  ['extra walls have no side', () => {
    const r = addWall(shape(empty, 4, 3), { length_m: 1.2 }, id)
    assert.deepEqual([r.walls[4].label, r.walls[4].side, wallSide(r, 4)], ['Wall 5', undefined, undefined])
    const g = planGeometry(r, { width: 400, height: 400 })
    assert.deepEqual([g.walls.length, g.extras.map((e) => [e.index, e.length])], [4, [[4, 120]]])
  }],
  ['imported room: index gives the side, and survives a removal', () => {
    const r = imported([4, 3, 4.1, 3.1, 1])
    assert.deepEqual([0, 1, 2, 3, 4].map((i) => wallSide(r, i)), ['front', 'right', 'rear', 'left', undefined])
    const less = removeWall(r, 'w0')
    assert.deepEqual([0, 1, 2, 3].map((i) => wallSide(less, i)), ['right', 'rear', 'left', undefined])
    assert.deepEqual(lengths(less), [3, 4.1, 3.1, 1])
    assert.deepEqual(lengths(shape(r, 9, 8)), [4, 3, 4.1, 3.1, 1])
    assert.equal(addWall(imported([4, 3]), { length_m: 1 }, id).walls[2].side, undefined)
  }],
  ['imported swapped room keeps its orientation once sides are written down', () => {
    const r = imported([3, 4, 3, 4], { length_m: 4, width_m: 3 })
    const box = { width: 400, height: 400 }
    const before = planGeometry(r, box)
    const after = planGeometry(removeWall(r, 'w2'), box)
    assert.deepEqual([after.width, after.height], [before.width, before.height])
  }],
  ['geometry: front along the bottom, thin room widened, estimated flag', () => {
    const r = shape(empty, 12, 1)
    const g = planGeometry(r, { width: 360, height: 360, minSide: 96 })
    assert.deepEqual([g.width, g.height, g.estimated], [360, 96, false])
    assert.deepEqual(g.walls[0], { side: 'front', x1: 0, y1: 96, x2: 360, y2: 96, wallId: r.walls[0].id, index: 0 })
    assert.equal(planGeometry(r, { width: 360, height: 360 }).height, 30)
    assert.equal(planGeometry(empty, { width: 360, height: 360 }).estimated, true)
    const tall = planGeometry(shape(empty, 1, 12), { width: 360, height: 360, minSide: 96 })
    assert.deepEqual([tall.width, tall.height], [96, 360])
  }],
  ['plan: marks of an issue turned off are kept but not drawn', () => {
    const made = shape(empty, 4, 3)
    const on: CaptureRoom = {
      ...made,
      issues: ['damp'],
      walls: made.walls.map((w, i) => (i ? w : { ...w, affected: ['damp'] })),
      work: { 'damp.membrane': { on: true, wall_ids: [made.walls[0].id], values: {}, source: {} } },
    }
    const off: CaptureRoom = { ...on, issues: [] }
    const drawn = renderPlanSvg(on)
    assert.match(drawn, /issue-damp[\s\S]*Affected: Damp[\s\S]*Work: /)
    assert.doesNotMatch(renderPlanSvg(off), /issue-damp|Affected: Damp|Work: /)
    assert.equal(renderPlanSvg({ ...off, issues: ['damp'] }), drawn)
  }],
]

let failed = 0
for (const [name, run] of tests) {
  try {
    run()
    console.log(`PASS  ${name}`)
  } catch (e) {
    failed++
    console.log(`FAIL  ${name}\n      ${String((e as Error).message).slice(0, 500)}`)
  }
}
console.log(failed ? 'ROOMS FAIL' : 'ROOMS PASS')
process.exit(failed ? 1 : 0)
