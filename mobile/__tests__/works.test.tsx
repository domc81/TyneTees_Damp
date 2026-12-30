import {
  CATALOGUE,
  toLegacy,
  worksView,
  type CaptureRoom,
  type CaptureWall,
  type WorkField,
  type WorkItem,
  fieldRange,
} from '@core'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { router } from 'expo-router'
import WorksScreen from '@/app/survey/[id]/works/[roomId]'
import { Whole } from '@/components/stages/Whole'
import { newRoom } from '@/components/room/model'
import { ToastProvider } from '@/components/ui'
import { resetStore, store } from './helpers/capture'

const mockParams: Record<string, string | undefined> = {}
jest.mock('@/lib/app', () => jest.requireActual('./helpers/capture').appMock())
jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), dismissTo: jest.fn() },
  useLocalSearchParams: () => mockParams,
  Redirect: ({ href }: { href: { pathname: string } }) => {
    const { Text } = jest.requireActual('react-native')
    return <Text testID="redirect">{href.pathname}</Text>
  },
}))

const ISSUES = ['damp', 'condensation', 'timber_decay', 'woodworm'] as const
type Issue = (typeof ISSUES)[number]

const wall = (id: string, label: string, length_m: number, affected: Issue[] = []): CaptureWall => ({
  id,
  label,
  length_m,
  affected,
  has_wallpaper: false,
  radiators: 0,
  sockets: 0,
  readings: [],
})

const makeRoom = (issues: Issue[], patch: Partial<CaptureRoom> = {}): CaptureRoom => ({
  ...newRoom('r1', 'Lounge', 'ground'),
  shape: { length_m: 4, width_m: 3, height_m: 2.4 },
  walls: [
    wall('w1', 'Front', 4, issues.slice(0, 1)),
    wall('w2', 'Right', 3),
    wall('w3', 'Rear', 4),
    wall('w4', 'Left', 3),
  ],
  issues,
  ...patch,
})

function seed(rooms: CaptureRoom[]) {
  resetStore()
  store.capture = { ...store.capture, rooms }
}

async function mount(where: 'room' | 'whole', params: Record<string, string> = {}) {
  for (const key of Object.keys(mockParams)) delete mockParams[key]
  Object.assign(mockParams, { id: 's', ...(where === 'room' ? { roomId: 'r1' } : {}), ...params })
  return render(<ToastProvider>{where === 'room' ? <WorksScreen /> : <Whole id="s" />}</ToastProvider>)
}

const press = async (testID: string) => {
  await fireEvent.press(screen.getByTestId(testID))
}
const there = (testID: string) => screen.queryByTestId(testID) !== null

async function type(testID: string, digits: string) {
  await press(testID)
  for (const key of digits) await press(`${testID}-pad-key-${key}`)
  await press(`${testID}-pad-done`)
}

const viewOf = (item: WorkItem) =>
  worksView(store.capture, item.issue === 'property' ? undefined : 'r1').find((v) => v.item.id === item.id)

async function switchOn(item: WorkItem) {
  if (viewOf(item)?.active) return
  if (item.companionOf) {
    const parent = CATALOGUE.find((i) => i.id === item.companionOf![0])!
    await switchOn(parent)
    await press(`wall-chip-${parent.id}-w1`)
  } else {
    await press(`switch-${item.id}`)
  }
  expect(viewOf(item)?.active).toBe(true)
}

/** Where the legacy survey shape keeps this field. */
function legacy(item: WorkItem, field: WorkField): unknown {
  const out = toLegacy(store.capture) as any
  const iface = field.iface ?? item.iface
  if (item.issue !== 'property') return out.rooms[0].room_data[iface]?.[field.field]
  const extra = out.survey_data.additional_works
  return iface === 'piv' ? extra.condensation_piv?.[field.field] : extra[field.field]
}

/** Opens the "More" disclosure if the field is behind it. */
async function reveal(item: WorkItem, field: WorkField) {
  const id = `f-${item.id}-${field.field}`
  const probe = field.kind === 'choice' ? `${id}-${field.options![0].value}` : id
  const shown = () =>
    there(probe) || there(`${id}-yes`) || there(`${id}-add`) || there(`${id}-0`)
  if (!shown() && there(`more-${item.id}`)) await press(`more-${item.id}`)
}

/** Answers whatever a field's showWhen depends on, through the screen. */
async function satisfy(item: WorkItem, field: WorkField) {
  const when = field.showWhen
  if (!when) return
  const level = CATALOGUE.filter((i) => (i.issue === 'property') === (item.issue === 'property'))
  const wanted = Array.isArray(when.equals) ? when.equals : [when.equals]
  const toggle = level.find((i) => i.onField === when.field && i.iface === item.iface)
  const own = item.fields.find((f) => f.field === when.field)
  const owner = own ? item : level.find((i) => i.iface === item.iface && i.fields.some((f) => f.field === when.field))
  if (!owner) {
    expect(toggle).toBeDefined()
    if (!when.not) await switchOn(toggle!)
    return
  }
  await switchOn(owner)
  const driver = owner.fields.find((f) => f.field === when.field)!
  await satisfy(owner, driver)
  await reveal(owner, driver)
  const pick =
    driver.kind === 'boolean'
      ? (wanted[0] as boolean) !== !!when.not
      : when.not
        ? driver.options!.find((o) => !wanted.includes(o.value) && !driver.unsupportedOptions?.includes(o.value as never))!.value
        : wanted[0]
  const chip = `f-${owner.id}-${driver.field}-${driver.kind === 'boolean' ? (pick ? 'yes' : 'no') : pick}`
  if (legacy(owner, driver) !== pick) await press(chip)
}

/** Enters a value with the field's own control and returns what should be stored. */
async function enter(item: WorkItem, field: WorkField): Promise<void> {
  const id = `f-${item.id}-${field.field}`
  const read = () => legacy(item, field)
  const suggested = viewOf(item)!.fields.find((f) => f.field.field === field.field)!
  if (suggested.state === 'suggested') {
    await press(`accept-${item.id}-${field.field}`)
    expect(read()).toEqual(suggested.value)
  }
  if (field.kind === 'number' || field.kind === 'count') {
    // Within the field's own limits, which the keypad holds the figure to
    const value = Math.min(7, fieldRange(field).max)
    await type(id, String(value))
    expect(read()).toBe(value)
  } else if (field.kind === 'choice') {
    const usable = field.options!.filter((o) => !field.unsupportedOptions?.includes(o.value as never))
    const next = usable.find((o) => o.value !== read()) ?? usable[0]
    await press(`${id}-${next.value}`)
    expect(read()).toBe(next.value)
  } else if (field.kind === 'boolean') {
    const next = read() !== true
    await press(`${id}-${next ? 'yes' : 'no'}`)
    expect(read()).toBe(next)
  } else if (field.kind === 'lengths') {
    await type(`${id}-add`, '6')
    expect((read() as number[]).at(-1)).toBe(6)
  } else if (field.kind === 'joists') {
    await press(`${id}-add`)
    await press(`${id}-0-size-${field.options![1].value}`)
    await type(`${id}-0-quantity`, '5')
    await type(`${id}-0-length`, '3')
    expect(read()).toEqual([{ size: field.options![1].value, quantity: 5, length: 3 }])
  } else {
    await press(`${id}-add`)
    await press(`${id}-type-${field.options![0].value}`)
    await type(`${id}-0-count`, '4')
    expect(read()).toEqual([{ type: field.options![0].value, count: 4 }])
  }
}

const exercised = new Set<string>()
const switched = new Set<string>()

test.each(CATALOGUE.map((i) => [i.id, i] as const))('%s renders, switches on and writes every field', async (_, item) => {
  const where = item.issue === 'property' ? 'whole' : 'room'
  const findings = item.activeWhenFinding
    ? { [item.issue]: { [item.activeWhenFinding.field]: item.activeWhenFinding.equals } }
    : {}
  // Whole-property items are priced by the issues on the job, so give it all of them
  seed([makeRoom(item.issue === 'property' ? [...ISSUES] : [item.issue], { findings })])
  await mount(where)
  if (where === 'whole' && !there(`switch-${item.id}`) && there('not-charged')) await press('not-charged')

  await switchOn(item)
  switched.add(item.id)
  expect(screen.getAllByText(item.label).length).toBeGreaterThan(0)
  if (item.onField) {
    const out = toLegacy(store.capture) as any
    const extra = out.survey_data.additional_works
    const bag =
      item.issue !== 'property' ? out.rooms[0].room_data[item.iface] : item.iface === 'piv' ? extra.condensation_piv : extra
    expect(bag[item.onField]).toBe(true)
  }
  if (item.scope === 'walls' && !item.companionOf) await press(`walls-${item.id}-front`)

  for (const field of item.fields) {
    await satisfy(item, field)
    await reveal(item, field)
    await enter(item, field)
    exercised.add(`${item.id}.${field.field}`)
  }
})

test('nothing in the catalogue was skipped', () => {
  expect(switched.size).toBe(CATALOGUE.length)
  expect(exercised.size).toBe(CATALOGUE.reduce((n, i) => n + i.fields.length, 0))
})

const roomData = () => (toLegacy(store.capture) as any).rooms[0].room_data

test('walls tapped on the plan fill the figures; a suggestion is not costed until accepted', async () => {
  seed([makeRoom(['damp'])])
  await mount('room')
  await press('switch-damp.tanking')
  expect(screen.getByText('Use the damp wall: Front')).toBeTruthy()
  expect(store.capture.rooms[0].work['damp.tanking'].wall_ids ?? []).toEqual([])
  await press('walls-damp.tanking-front')
  // must-fail control: the suggested area is on screen but absent from the costed survey
  expect(screen.getByTestId('f-damp.tanking-tanking_area').props.accessibilityLabel).toMatch(/suggested, not accepted/)
  expect(roomData().damp.tanking_area).toBeUndefined()
  await press('accept-damp.tanking-tanking_area')
  expect(roomData().damp.tanking_area).toBeGreaterThan(0)
})

test('a changed figure survives a new measurement and goes back in one tap', async () => {
  seed([makeRoom(['damp'])])
  await mount('room')
  await press('switch-damp.floor_resin')
  expect(roomData().damp.floor_area).toBe(12)
  await type('f-damp.floor_resin-floor_area', '9')
  await act(async () => {
    const room = store.capture.rooms[0]
    store.capture = { ...store.capture, rooms: [{ ...room, shape: { ...room.shape, length_m: 5 } }] }
  })
  await mount('room')
  expect(roomData().damp.floor_area).toBe(9)
  expect(screen.getByText('You changed this. Measurements give 15 m²')).toBeTruthy()
  await press('use-damp.floor_resin-floor_area')
  expect(roomData().damp.floor_area).toBe(15)
})

test('either/or switches the other off and Undo puts it back exactly', async () => {
  seed([makeRoom(['damp'])])
  await mount('room')
  await press('switch-damp.membrane')
  await press('walls-damp.membrane-front')
  const before = store.capture.rooms[0].work['damp.membrane']
  await press('switch-damp.tanking')
  expect(screen.getByText('Membrane switched off: a room has one or the other', { exact: false })).toBeTruthy()
  expect(store.capture.rooms[0].work['damp.membrane'].on).toBe(false)
  await press('toast-action')
  expect(store.capture.rooms[0].work['damp.membrane']).toEqual(before)
  expect(store.capture.rooms[0].work['damp.tanking']).toBeUndefined()
})

test('switching off keeps the figures', async () => {
  seed([makeRoom(['damp'])])
  await mount('room')
  await press('switch-damp.floor_resin')
  await type('f-damp.floor_resin-floor_area', '9')
  await press('switch-damp.floor_resin')
  expect(screen.getByText('Your figures are kept')).toBeTruthy()
  await press('switch-damp.floor_resin')
  expect(roomData().damp.floor_area).toBe(9)
})

test('an L-shaped room keeps length times width for the floor', async () => {
  const base = makeRoom(['damp'])
  seed([{ ...base, walls: [...base.walls, wall('w5', 'Nib', 1), wall('w6', 'Return', 1)] }])
  await mount('room')
  await press('switch-damp.floor_resin')
  expect(roomData().damp.floor_area).toBe(12)
})

test('travel: 0 miles is an answer and people start unanswered', async () => {
  seed([makeRoom(['damp'])])
  await mount('whole')
  expect(screen.getByTestId('people-value')).toHaveTextContent('Not set')
  await type('distance', '0')
  expect(store.capture.travel.distance_from_office).toBe(0)
  await press('people-more')
  await press('people-more')
  await press('people-less')
  await press('people-less')
  expect(store.capture.travel.num_men_travelling).toBe(1)
  await press('whole-next')
  expect(router.replace).toHaveBeenLastCalledWith({
    pathname: '/survey/[id]/[stage]',
    params: { id: 's', stage: 'check' },
  })
})

test('work not charged on this job is put aside with the reason', async () => {
  seed([makeRoom(['damp'])])
  await mount('whole')
  expect(there('switch-property.piv')).toBe(false)
  await press('not-charged')
  await press('switch-property.piv')
  expect(screen.getByTestId('warning-property.piv')).toHaveTextContent('Only charged on jobs with condensation.')
})

test('a link opens the field it names', async () => {
  const item = CATALOGUE.find(
    (i) => i.issue === 'damp' && i.fields.some((f) => f.required || f.derive) && i.fields.some((f) => !f.required && !f.derive)
  )!
  const rare = item.fields.find((f) => !f.required && !f.derive && !f.showWhen)!
  seed([makeRoom(['damp'], { work: { [item.id]: { on: true, values: {}, source: {} } } })])
  await mount('room', { item: item.id, field: rare.field })
  expect(screen.getByTestId(`more-${item.id}`).props.accessibilityState).toEqual({ expanded: true })
})

test('the footer leads to the next room, then to the whole property', async () => {
  seed([makeRoom(['damp']), { ...makeRoom(['damp']), id: 'r2', name: 'Hall' }])
  await mount('room')
  await press('works-next-room')
  expect(router.push).toHaveBeenLastCalledWith({
    pathname: '/survey/[id]/room/[roomId]',
    params: { id: 's', roomId: 'r2' },
  })
  seed([makeRoom(['damp'])])
  await mount('room')
  await press('works-whole')
  expect(router.dismissTo).toHaveBeenLastCalledWith({
    pathname: '/survey/[id]/[stage]',
    params: { id: 's', stage: 'whole' },
  })
})

test('a room with no issue points back to it, and a sent survey redirects', async () => {
  seed([makeRoom([])])
  await mount('room')
  expect(screen.getByText('Turn on an issue in the room first.')).toBeTruthy()
  seed([makeRoom(['damp'])])
  store.readOnly = true
  await mount('room')
  expect(screen.getByTestId('redirect')).toHaveTextContent('/survey/[id]/sent')
})
