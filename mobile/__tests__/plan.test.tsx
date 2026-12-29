import { setRoomShape, type CaptureRoom, type WallSide } from '@core'
import { render, screen } from '@testing-library/react-native'
import { setWallIssues, takeWall } from '../components/room/edits'
import { layoutPlan, sideBox, type Box } from '../components/room/planLayout'
import { RoomPlan } from '../components/room/RoomPlan'
import { size } from '../theme'

let n = 0
const newId = () => `w${++n}`
const blank: CaptureRoom = {
  id: 'r',
  name: 'Hall',
  floor_level: 'ground',
  shape: {},
  walls: [],
  issues: [],
  findings: {},
  work: {},
}
const sized = (length_m: number, width_m: number, from = blank) =>
  setRoomShape(from, { ...from.shape, length_m, width_m }, newId)

const overlap = (a: Box, b: Box) =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height

test.each([
  [12, 1],
  [1, 12],
  [4, 3],
  [0.1, 50],
])('a %s by %s room has separate, full sized wall targets inside the card', (length, width) => {
  for (const card of [280, 320, 640]) {
    const g = layoutPlan(sized(length, width), card)
    const sides: WallSide[] = ['front', 'right', 'rear', 'left']
    const boxes = sides.map((side) => sideBox(side, card, g.width, g.height))
    boxes.forEach((a, i) => {
      expect(Math.min(a.width, a.height)).toBeGreaterThanOrEqual(size.targetSm - 0.001)
      expect(a.x).toBeGreaterThanOrEqual(0)
      expect(a.y).toBeGreaterThanOrEqual(0)
      expect(a.x + a.width).toBeLessThanOrEqual(card + 0.001)
      for (const b of boxes.slice(i + 1)) expect(overlap(a, b)).toBe(false)
    })
  }
})

test('wall ids and readings survive 4x3, 5x3, 3x4', () => {
  const first = sized(4, 3)
  const read = { ...first, walls: first.walls.map((w) => ({ ...w, readings: [{ height_m: 0.3, value: 20 }] })) }
  const last = sized(3, 4, sized(5, 3, read))
  expect(last.walls.map((w) => w.id)).toEqual(first.walls.map((w) => w.id))
  expect(last.walls.map((w) => w.readings)).toEqual(read.walls.map((w) => w.readings))
  expect(last.walls.map((w) => w.length_m)).toEqual([3, 4, 3, 4])
})

test('putting a removed wall back restores it and its work selection', () => {
  const made = sized(4, 3)
  const id = made.walls[1].id
  const room = { ...made, work: { 'damp.membrane': { on: true, wall_ids: [id], values: {}, source: {} } } }
  const taken = takeWall(room, id)
  expect(taken.restore(taken.remove(room))).toEqual(room)
})

test("labels use the phone's decimal comma", () => {
  const spy = jest.spyOn(Intl, 'NumberFormat')
  spy.mockImplementation(() => ({ formatToParts: () => [{ type: 'decimal', value: ',' }] }) as never)
  try {
    render(<RoomPlan room={sized(4.5, 3.25)} />)
    expect(screen.getByLabelText('Front wall, 4,5 metres')).toBeTruthy()
    expect(screen.getAllByText(/4,5 m/).length).toBeGreaterThan(0)
  } finally {
    spy.mockRestore()
  }
})

test('a mark hidden by an issue being off is kept, and choosing it again turns the issue on', () => {
  const made = sized(4, 3)
  const id = made.walls[0].id
  const hidden = setWallIssues(made, id, ['damp'])
  const off = { ...hidden, issues: [] }
  const other = setWallIssues(off, id, ['woodworm'])
  expect(other.walls[0].affected).toEqual(['damp', 'woodworm'])
  expect(other.issues).toEqual(['woodworm'])
  const again = setWallIssues(off, id, ['damp'])
  expect(again.issues).toEqual(['damp'])
  expect(again.walls[0].affected).toEqual(['damp'])
})
