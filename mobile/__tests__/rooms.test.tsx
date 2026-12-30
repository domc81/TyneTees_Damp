// Room screens over the real store: what is tapped is what gets saved.
import { FINDINGS, renderPlanSvg, type CaptureRoom, type CaptureV2 } from '@core'
import type { FindingField } from '@core/catalogue'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { router } from 'expo-router'
import { renderRouter } from 'expo-router/testing-library'
import { ISSUES } from '../components/room/model'
import * as database from '../lib/db'
import { startApp } from './helpers/app'
import { fakeServer } from './helpers/server'
import { openNodeDb } from './helpers/sqlite'

const mockStore = new Map<string, string>()

jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: async () => {}, hideAsync: async () => {} }))
jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: async () => {} }))
jest.mock('expo-updates', () => ({ updateId: null }))
jest.mock('expo-crypto', () => ({ randomUUID: () => jest.requireActual('crypto').randomUUID() }))
jest.mock('expo-local-authentication', () => ({
  getEnrolledLevelAsync: async () => 0,
  authenticateAsync: async () => ({ success: true }),
}))
jest.mock('expo-network', () => ({
  getNetworkStateAsync: async () => ({ isConnected: false }),
  addNetworkStateListener: () => ({ remove() {} }),
}))
jest.mock('../lib/config', () => ({ readConfig: () => jest.requireActual('./helpers/server').config }))
jest.mock('../lib/platform', () => ({
  secureStore: {
    get: async (k: string) => mockStore.get(k) ?? null,
    set: async (k: string, v: string) => void mockStore.set(k, v),
    remove: async (k: string) => void mockStore.delete(k),
  },
  mediaFiles: { uri: (_k: string, n: string) => n, list: async () => [], wipeAll: async () => {} },
  picker: { pending: async () => [] },
  imaging: {},
  recorder: {},
}))

const room = (patch: Partial<CaptureRoom> = {}): CaptureRoom => ({
  id: 'r1',
  name: 'Kitchen',
  room_type: 'kitchen',
  floor_level: 'ground',
  shape: {},
  walls: [],
  issues: [],
  findings: {},
  work: {},
  ...patch,
})

const measured = (): CaptureRoom =>
  room({
    shape: { length_m: 4, width_m: 3, height_m: 2.4, walls_made: true },
    walls: (['front', 'right', 'rear', 'left'] as const).map((side, i) => ({
      id: `w-${side}`,
      side,
      label: side.charAt(0).toUpperCase() + side.slice(1),
      length_m: i % 2 ? 3 : 4,
      affected: side === 'front' ? ['damp' as const] : [],
      has_wallpaper: false,
      radiators: 0,
      sockets: 0,
      readings: side === 'front' ? [{ height_m: 0.3, value: 22 }] : [],
    })),
  })

const withWork = (): CaptureRoom => ({
  ...measured(),
  issues: ['damp'],
  findings: { damp: { urgency: 'red' } },
  work: {
    'damp.membrane': {
      on: true,
      wall_ids: ['w-front'],
      values: { membrane_height: '1m' },
      source: { membrane_height: 'surveyor' },
    },
  },
})

const SEEDS: Record<string, CaptureRoom[]> = {
  measure: [room()],
  walls: [withWork()],
  findings: [room()],
  offon: [withWork()],
  rooms: [room({ name: 'Bedroom' }), room({ id: 'r2', name: 'Hall', floor_level: 'first' })],
}

let db: Awaited<ReturnType<typeof openNodeDb>>

beforeAll(async () => {
  const server = fakeServer()
  for (const [id, rooms] of Object.entries(SEEDS)) {
    server.add(id)
    server.surveys.get(id)!.capture.rooms = rooms
  }
  const first = await startApp({ server })
  await first.signIn()
  await first.sync.run()
  for (const id of Object.keys(SEEDS)) await first.sync.downloadSurvey(id)
  for (const [k, v] of first.store.values) mockStore.set(k, v)
  await first.db.close()
  db = await openNodeDb(first.file)
  jest.spyOn(database, 'openExpoDb').mockImplementation(async () => db)
  global.fetch = jest.fn().mockRejectedValue(new TypeError('Network request failed'))
})

// expo-router's test harness installs its own Reanimated mock, without this hook
jest.requireMock('react-native-reanimated').useReducedMotion = () => false

const stored = async (id: string): Promise<CaptureV2> =>
  JSON.parse((await db.first<{ capture: string }>('SELECT capture FROM surveys WHERE id = ?', [id]))!.capture)

const storedRoom = async (id: string) => (await stored(id)).rooms[0]

const saved = (id: string, check: (r: CaptureRoom) => void) => waitFor(async () => check(await storedRoom(id)))

async function open(survey: string, path = '/room/r1') {
  renderRouter('./app', { initialUrl: '/' })
  await screen.findByText('Test Client', {}, { timeout: 5000 }).catch(() => {})
  act(() => router.push(`/survey/${survey}${path}` as never))
}

const press = async (testID: string) => fireEvent.press(await screen.findByTestId(testID))

async function type(pad: string, digits: string) {
  for (const key of digits) await press(`${pad}-key-${key}`)
}

test('measuring 4, 3, 2.4 makes four walls on screen and on the report plan', async () => {
  await open('measure')
  await press('measure-room')
  await type('dim-pad', '4')
  await press('dim-pad-next')
  await saved('measure', (r) => expect(r.shape.length_m).toBe(4))
  await type('dim-pad', '3')
  await press('dim-pad-next')
  await saved('measure', (r) => expect(r.walls).toHaveLength(4))
  await type('dim-pad', '2.4')
  await press('dim-pad-done')
  await saved('measure', (r) => expect(r.shape.height_m).toBe(2.4))

  const result = await storedRoom('measure')
  expect(result.walls.map((w) => w.length_m)).toEqual([4, 3, 4, 3])
  for (const side of ['front', 'right', 'rear', 'left']) {
    expect(await screen.findByTestId(`plan-wall-${side}`)).toBeTruthy()
  }
  expect(screen.getByLabelText('Front wall, 4 metres')).toBeTruthy()
  expect(renderPlanSvg(result).match(/class="wall/g)).toHaveLength(4)
})

test('a wall edit moves the calculated work, readings are kept, and removal can be undone', async () => {
  await open('walls')
  await saved('walls', (r) => expect(r.walls).toHaveLength(4))
  expect(await screen.findByLabelText('Front wall, 4 metres, damp, 1 reading')).toBeTruthy()

  await press('plan-wall-front')
  await press('wall-details')
  await press('wall-length')
  await type('wall-length-pad', '5')
  await press('wall-length-pad-done')
  await saved('walls', (r) => expect(r.work['damp.membrane'].values.membrane_wall_lengths).toEqual([5]))

  await press('add-reading')
  await press('preset-1')
  await type('reading-pad', '18')
  await press('reading-pad-done')
  await saved('walls', (r) =>
    expect(r.walls[0].readings).toEqual([
      { height_m: 0.3, value: 22 },
      { height_m: 1, value: 18 },
    ])
  )
  await press('reading-remove-1')
  await press('reading-undo')
  await saved('walls', (r) => expect(r.walls[0].readings).toHaveLength(2))

  const before = await storedRoom('walls')
  await press('wall-remove')
  await saved('walls', (r) => {
    expect(r.walls).toHaveLength(3)
    expect(r.work['damp.membrane'].wall_ids).toEqual([])
  })
  expect(await screen.findByTestId('plan-restore-front')).toBeTruthy()
  await press('toast-action')
  await saved('walls', (r) => expect(r).toEqual(before))
})

/** A press that gives the field a legal value, and that value. */
async function answer(f: FindingField): Promise<unknown> {
  const id = `finding-${f.field}`
  if (f.field === 'urgency') {
    await press(`${id}-amber`)
    return 'amber'
  }
  if (f.kind === 'boolean') {
    await press(`${id}-yes`)
    return true
  }
  if (f.kind === 'number') {
    await press(id)
    await type(`${id}-pad`, '55')
    await press(`${id}-pad-done`)
    return 55
  }
  const value = f.options!.find((o) => o.value !== 'none')!.value
  await press(`${id}-${value}`)
  return f.kind === 'multi' ? [value] : value
}

test('every finding has a control that writes its key', async () => {
  await open('findings')
  for (const { key } of ISSUES) {
    await press(`issue-${key}`)
    await saved('findings', (r) => expect(r.issues).toContain(key))
    // Catalogue order puts each question before those that depend on it
    for (const field of FINDINGS[key]) {
      if (field.showWhen) {
        expect((await storedRoom('findings')).findings[key]?.[field.showWhen.field]).toBe(field.showWhen.equals)
      }
      const value = await answer(field)
      await saved('findings', (r) => expect(r.findings[key]?.[field.field]).toEqual(value))
    }
    await press('findings-done')
  }
})

test('turning an issue off and on again keeps everything', async () => {
  await open('offon')
  const cycle = async () => {
    await press('issue-damp')
    await press('issue-off')
    await saved('offon', (r) => expect(r.issues).toEqual([]))
    expect(screen.queryByLabelText(/^Front wall.*damp/)).toBeNull()
    expect(screen.getByLabelText('Front wall, 4 metres, 1 reading')).toBeTruthy()
    expect(await screen.findByText('Your answers are kept')).toBeTruthy()
    await press('issue-damp')
    await saved('offon', (r) => expect(r.issues).toEqual(['damp']))
    await press('findings-done')
    expect(screen.getByLabelText('Front wall, 4 metres, damp, 1 reading')).toBeTruthy()
  }
  await screen.findByTestId('issue-damp')
  // The first save also fills in calculated quantities, so compare from there
  await cycle()
  const before = await storedRoom('offon')
  expect(before).toMatchObject({
    findings: { damp: { urgency: 'red' } },
    walls: withWork().walls,
    work: { 'damp.membrane': { on: true, wall_ids: ['w-front'] } },
  })
  await cycle()
  expect(await storedRoom('offon')).toEqual(before)
})

test('rooms are added with the next number, deleted and put back in place', async () => {
  await open('rooms', '/rooms')
  await press('add-room-open')
  fireEvent.changeText(await screen.findByTestId('room-name-input'), 'Bedroom')
  await press('room-name-add')
  await waitFor(async () => expect((await stored('rooms')).rooms).toHaveLength(3))
  const added = (await stored('rooms')).rooms[2]
  expect([added.name, added.floor_level, added.room_type]).toEqual(['Bedroom 2', 'first', 'bedroom'])

  const before = await stored('rooms')
  act(() => router.dismissTo('/survey/rooms/rooms' as never))
  await press('room-card-r1')
  await press('room-menu')
  await press('delete-room')
  await waitFor(async () => expect((await stored('rooms')).rooms.map((r) => r.id)).not.toContain('r1'))
  await press('toast-action')
  await waitFor(async () => expect(await stored('rooms')).toEqual(before))
})

test('a room with work offers it next, and the list says how much is on', async () => {
  await open('walls')
  expect(await screen.findByTestId('room-works')).toBeTruthy()
  act(() => router.push('/survey/walls/rooms' as never))
  expect(await screen.findByTestId('room-works-r1')).toHaveTextContent('1 work')
})

test('a link opens the wall it names', async () => {
  await open('walls', '/room/r1?wall=w-front')
  expect(await screen.findByTestId('wall-done')).toBeTruthy()
})

test('a link opens the findings it names', async () => {
  await open('walls', '/room/r1?issue=damp')
  expect(await screen.findByTestId('findings-done')).toBeTruthy()
})
