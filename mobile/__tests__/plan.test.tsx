import { setRoomShape, type CaptureRoom, type WallSide } from '@core'
import { render, screen } from '@testing-library/react-native'
import { setWallIssues, takeWall } from '../components/room/edits'
import { CANVAS, layoutPlan, overlaps, planHeight, planScene, sideBox, type PlanItem } from '../components/room/planLayout'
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
      for (const b of boxes.slice(i + 1)) expect(overlaps(a, b)).toBe(false)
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
    expect(screen.getAllByText('4,5').length).toBeGreaterThan(0)
    expect(screen.getAllByLabelText('4,5 m', { includeHiddenElements: true }).length).toBeGreaterThan(0)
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

/** Every pair of labels that covers one another, or a label off the card. */
function clashes(items: PlanItem[], card: number, canvas: number): string[] {
  const found = items
    .filter((a) => a.x < -0.001 || a.y < -0.001 || a.x + a.width > card + 0.001 || a.y + a.height > canvas + 0.001)
    .map((a) => `${a.key} off the card`)
  items.forEach((a, i) => {
    for (const b of items.slice(i + 1)) if (overlaps(a, b)) found.push(`${a.key} over ${b.key}`)
  })
  return found
}

const busy = (room: CaptureRoom, readings: number): CaptureRoom => ({
  ...room,
  name: 'Master bedroom 2',
  issues: ['damp', 'condensation', 'timber_decay', 'woodworm'],
  shape: { ...room.shape, height_m: 2.4 },
  walls: room.walls.map((w) => ({
    ...w,
    affected: ['damp', 'condensation', 'timber_decay', 'woodworm'],
    readings: Array.from({ length: readings }, (_, i) => ({ height_m: 0.2 * (i + 1), value: 99.5 - i })),
  })),
})

const lShape = () => {
  const made = sized(5, 4)
  // Two sides cut back and two extra walls, as an L-shaped room is recorded
  const walls = made.walls.map((w, i) => (i < 2 ? { ...w, length_m: w.length_m - 2 } : w))
  const extra = ['Wall 5', 'Wall 6'].map((label, i) => ({ ...walls[0], id: `x${i}`, label, side: undefined, length_m: 2 }))
  return { ...made, walls: [...walls, ...extra] }
}

const SHAPES: [string, () => CaptureRoom][] = [
  ['square', () => sized(4, 4)],
  ['1 x 6', () => sized(1, 6)],
  ['6 x 1', () => sized(6, 1)],
  ['L-shape', lShape],
  ['five walls', () => ({ ...lShape(), walls: lShape().walls.slice(0, 5) })],
  ['open side', () => takeWall(sized(1.25, 12.75), sized(1.25, 12.75).walls[0].id).remove(sized(4, 3))],
]

describe.each(SHAPES)('the labels on a %s room', (_, shape) => {
  it.each([280, 350])('stay apart and on a %s wide card', (card) => {
    for (const readings of [0, 2, 8]) {
      for (const fontScale of [1, 1.3]) {
        for (const canvas of [300, 380]) {
          for (const room of [shape(), busy(shape(), readings)]) {
            const { items, walls } = planScene(room, card, canvas, fontScale)
            expect(clashes(items, card, canvas)).toEqual([])
            expect(items.filter((i) => i.kind === 'area')).toHaveLength(1)
            const sides = walls.filter((w) => room.walls[w.index].readings.length).map((w) => w.side)
            for (const w of walls.filter((w) => room.walls[w.index].affected.length)) {
              expect(items.some((i) => i.kind === 'badge' && i.side === w.side)).toBe(true)
            }
            // Every wall crowded on the smallest phone is past what can be drawn
            for (const side of card === 350 && fontScale === 1 ? sides : []) {
              expect(items.some((i) => i.kind === 'reading' && i.side === side && i.highest)).toBe(true)
            }
          }
        }
      }
    }
  })
})

test.each(SHAPES)('two damp walls keep their letters and highest readings on a %s room', (_, shape) => {
  const room = busy(shape(), 0)
  const marked = {
    ...room,
    walls: room.walls.map((w, i) => ({
      ...w,
      affected: i < 2 ? (['damp'] as const).slice() : [],
      readings: i < 2 ? [{ height_m: 0.3, value: 24.5 }] : [],
    })),
  }
  for (const card of [280, 350]) {
    const { items, walls } = planScene(marked, card, 300)
    for (const wall of walls.filter((w) => w.index < 2)) {
      const on = items.filter((i) => i.side === wall.side).map((i) => i.kind)
      expect(on).toEqual(expect.arrayContaining(['badge', 'reading']))
    }
  }
})

test('the overlap check catches labels stacked on each other', () => {
  const { items } = planScene(busy(sized(4, 4), 2), 350, 380)
  const stacked = items.map((i) => (i.kind === 'reading' ? { ...i, x: items[0].x, y: items[0].y } : i))
  expect(clashes(stacked, 350, 380).length).toBeGreaterThan(0)
})

test('wall names go before the ceiling height, and that before the room name', () => {
  for (const [, shape] of SHAPES) {
    for (const card of [280, 350]) {
      for (const readings of [0, 2, 8]) {
        const kinds = new Set(planScene(busy(shape(), readings), card, 300, 1.3).items.map((i) => i.kind))
        if (kinds.has('wallName')) expect(kinds.has('ceiling')).toBe(true)
        if (kinds.has('ceiling')) expect(kinds.has('name')).toBe(true)
      }
    }
  }
  const roomy = planScene(busy(sized(4, 4), 0), 350, 440).items.map((i) => i.kind)
  expect(roomy).toEqual(expect.arrayContaining(['name', 'ceiling', 'area']))
})

test('the canvas hugs the drawing, between its limits', () => {
  const room = sized(4.2, 3)
  const height = planHeight(room, 320, 400)
  const { items, height: drawn } = planScene(room, 320, height)
  const pills = items.filter((i) => i.kind === 'pill')
  expect(Math.min(...pills.map((i) => i.y))).toBeCloseTo(size.icon.md, 0)
  expect(Math.max(...pills.map((i) => i.y + i.height))).toBeCloseTo(height - size.icon.md, 0)
  expect(drawn).toBeGreaterThan(height / 2)
  expect(planHeight(sized(12, 1), 320, 400)).toBe(CANVAS.min)
  expect(planHeight(sized(1, 12), 320, 400)).toBe(400)
})
