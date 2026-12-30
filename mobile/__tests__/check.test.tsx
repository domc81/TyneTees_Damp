import { fromLegacy, runChecks, type CaptureRoom, type CaptureV2, type CheckItem } from '@core'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import SentScreen from '../app/survey/[id]/sent'
import { checkHref } from '../components/check/target'
import { Check } from '../components/stages/Check'
import { ToastProvider } from '../components/ui'
import { emit, photo, resetStore, store } from './helpers/capture'

const mockRouter = {
  push: jest.fn(),
  replace: jest.fn(),
  dismissTo: jest.fn(),
}
const mockRedirect = jest.fn()
let mockParams: Record<string, string> = { id: 's1' }
let mockSync = 'synced'
const mockSyncNow = jest.fn()

jest.mock('expo-router', () => ({
  get router() {
    return mockRouter
  },
  Redirect: ({ href }: { href: unknown }) => {
    mockRedirect(href)
    return null
  },
  Stack: { Screen: () => null },
  useLocalSearchParams: () => mockParams,
}))
jest.mock('@/lib/app', () => ({
  ...jest.requireActual('./helpers/capture').appMock(),
  useSyncStatus: () => ({
    state: mockSync,
    waiting: 0,
    blocked: [],
    syncNow: mockSyncNow,
  }),
}))
jest.mock('@/components/survey/SyncStatus', () => ({ SyncStatus: () => null }))

const room = (patch: Partial<CaptureRoom>): CaptureRoom => ({
  id: 'r1',
  name: 'Hall',
  floor_level: 'ground',
  shape: { length_m: 4, width_m: 3 },
  walls: [],
  issues: [],
  findings: {},
  work: {},
  ...patch,
})

const front = () => photo({ id: 'front', step: 'site_details', category: 'building_exterior' })

const ready = (patch: Partial<CaptureV2> = {}): CaptureV2 => {
  const base = fromLegacy({}, [])
  return {
    ...base,
    site: {
      ...base.site,
      property_type: 'terraced',
      construction_type: 'solid_brick',
      approx_build_year: '1930',
    },
    external: { ...base.external, urgency: 'green' },
    travel: { distance_from_office: 5, num_men_travelling: 2 },
    rooms: [room({})],
    ...patch,
  }
}

const show = (node = <Check id="s1" />) => render(<ToastProvider>{node}</ToastProvider>)
const press = async (testID: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID))
  })
}

beforeEach(() => {
  jest.useFakeTimers()
  resetStore()
  store.capture = ready()
  store.photos = [front()]
  mockParams = { id: 's1' }
  mockSync = 'synced'
  jest.clearAllMocks()
})

const stage = (name: string, extra: object = {}) => ({
  pathname: '/survey/[id]/[stage]',
  params: { id: 's1', stage: name, ...extra },
})
const roomAt = (extra: object = {}) => ({
  pathname: '/survey/[id]/room/[roomId]',
  params: { id: 's1', roomId: 'r1', ...extra },
})
const works = (extra: object = {}) => ({
  pathname: '/survey/[id]/works/[roomId]',
  params: { id: 's1', roomId: 'r1', ...extra },
})

describe('where a check leads', () => {
  const capture = ready({ rooms: [room({ issues: ['damp'] })] })
  const at = (id: string, more: Partial<CheckItem> = {}): CheckItem => ({
    id,
    severity: 'block',
    message: id,
    ...more,
  })
  it.each<[CheckItem, object]>([
    [at('front_photo'), stage('property')],
    [at('property:approx_build_year'), stage('property')],
    [at('outside:urgency'), stage('outside')],
    [at('no_rooms'), stage('rooms')],
    [at('travel:num_men_travelling', { field: 'num_men_travelling' }), stage('whole')],
    [at('wall_reading:r1:w1', { roomId: 'r1', wallId: 'w1' }), roomAt({ wall: 'w1' })],
    [at('wall_height:r1:w1', { roomId: 'r1', wallId: 'w1' }), roomAt({ wall: 'w1' })],
    [at('no_finding:r1:damp', { roomId: 'r1', field: 'damp' }), roomAt({ issue: 'damp' })],
    [at('required:r1:x:area', { roomId: 'r1', itemId: 'x', field: 'area' }), works({ item: 'x', field: 'area' })],
    [at('height:r1:x', { roomId: 'r1', itemId: 'x' }), works({ item: 'x' })],
    [at('exclusive:r1:f', { roomId: 'r1', field: 'f' }), works({ field: 'f' })],
    [at('required:x:area', { itemId: 'x', field: 'area' }), stage('whole', { item: 'x', field: 'area' })],
    [at('non_finite:a', { field: 'capture.site.a' }), stage('property')],
    [at('non_finite:b', { field: 'capture.external.b' }), stage('outside')],
    [at('non_finite:c', { field: 'capture.rooms[0].shape.length_m' }), roomAt()],
    [at('non_finite:d', { field: 'capture.travel.num_men_travelling' }), stage('whole')],
    [at('required:gone:x', { roomId: 'gone', itemId: 'x' }), stage('rooms')],
  ])('%j', (check, href) => expect(checkHref('s1', check, capture)).toEqual(href))
})

describe('Check & submit, not ready', () => {
  beforeEach(() => {
    store.capture = ready({
      travel: {},
      rooms: [
        room({
          issues: ['damp', 'woodworm'],
          walls: [
            {
              id: 'w1',
              label: 'Front wall',
              length_m: 3,
              affected: ['damp'],
              has_wallpaper: false,
              radiators: 0,
              readings: [],
            } as unknown as CaptureRoom['walls'][number],
          ],
        }),
      ],
    })
    store.photos = []
  })

  it('holds the button and sends every row to its place', async () => {
    show()
    await press('submit')
    expect(store.submit).not.toHaveBeenCalled()
    expect(screen.getByTestId('submit').props.accessibilityState.disabled).toBe(true)
    const found = runChecks(store.capture, { photos: store.photos }).filter((c) => c.severity === 'block')
    expect(found.length).toBeGreaterThan(3)
    for (const check of found) {
      mockRouter.push.mockClear()
      await press(`check-${check.id}`)
      expect(mockRouter.push).toHaveBeenCalledWith(checkHref('s1', check, store.capture))
    }
  })

  it('turns red only once a submit has been tried', async () => {
    show()
    expect(screen.queryAllByTestId('mark-blocked')).toHaveLength(0)
    expect(screen.queryByText('Needed to submit')).toBeNull()
    await press('things-left')
    expect(screen.queryAllByTestId('mark-todo')).toHaveLength(0)
    expect(screen.getAllByText('Needed to submit').length).toBeGreaterThan(0)
  })
})

describe('Check & submit, ready', () => {
  it('submits once on a double tap and goes to the moment', async () => {
    let finish = () => {}
    store.submit = jest.fn(
      () =>
        new Promise<void>((resolve) => {
          finish = () => {
            store.readOnly = true
            emit()
            resolve()
          }
        })
    )
    show()
    expect(screen.getByText('Ready to send')).toBeTruthy()
    fireEvent.press(screen.getByTestId('submit'))
    fireEvent.press(screen.getByTestId('submit'))
    await act(async () => finish())
    expect(store.submit).toHaveBeenCalledTimes(1)
    expect(mockRouter.replace).toHaveBeenCalledWith({
      pathname: '/survey/[id]/sent',
      params: { id: 's1', moment: '1' },
    })
    // The moment must not be lost to the read-only redirect
    expect(mockRedirect).not.toHaveBeenCalled()
  })

  it('redirects when already read-only', () => {
    store.readOnly = true
    show()
    expect(mockRedirect).toHaveBeenCalledWith({
      pathname: '/survey/[id]/sent',
      params: { id: 's1' },
    })
  })

  it('says when it will send if offline', () => {
    mockSync = 'offline'
    show()
    expect(screen.getByText('It will send when you have signal.')).toBeTruthy()
  })

  it('lists an unaccepted suggestion as a warning that does not block', async () => {
    store.submission = {
      ...store.submission,
      state: 'rejected',
      checks: [
        {
          id: 'suggestion:r1:x:area',
          severity: 'warn',
          message: 'Hall: not accepted',
          roomId: 'r1',
          itemId: 'x',
        },
      ],
    }
    show()
    expect(screen.getByText('Worth checking')).toBeTruthy()
    expect(screen.getByTestId('mark-warn')).toBeTruthy()
    expect(screen.getByTestId('submit').props.accessibilityState.disabled).toBeFalsy()
    await press('check-suggestion:r1:x:area')
    expect(mockRouter.push).toHaveBeenCalledWith(works({ item: 'x' }))
  })

  it('shows what the office system rejected as blocked', () => {
    store.submission = {
      ...store.submission,
      state: 'rejected',
      checks: [
        {
          id: 'travel:num_men_travelling',
          severity: 'block',
          message: 'Server says men',
        },
      ],
    }
    show()
    expect(screen.getByText('The office system found something else to finish')).toBeTruthy()
    expect(screen.getByText('Server says men')).toBeTruthy()
    expect(screen.getByTestId('mark-blocked')).toBeTruthy()
    expect(screen.getByTestId('submit').props.accessibilityState.disabled).toBe(true)
  })

  it('writes proposal and limitation ids, and lists the work in words', () => {
    store.capture = ready({
      rooms: [room({})],
    })
    show()
    expect(screen.getByText('Nothing to quote yet')).toBeTruthy()
    const [proposal] = screen.getAllByTestId(/^proposal-./)
    const [limitation] = screen.getAllByTestId(/^limitation-./)
    fireEvent.press(proposal)
    fireEvent.press(limitation)
    expect(store.capture.proposal_items).toEqual([proposal.props.testID.replace('proposal-', '')])
    expect(store.capture.limitations).toEqual([limitation.props.testID.replace('limitation-', '')])
  })
})

describe('the sent screen', () => {
  const open = (state: typeof store.submission.state, extra: Partial<typeof store.submission> = {}) => {
    store.submission = { ...store.submission, state, ...extra }
    store.readOnly = state !== 'none' && state !== 'rejected'
    return show(<SentScreen />)
  }
  const noEditing = () => {
    expect(screen.queryAllByTestId(/^(proposal|limitation)-/)).toHaveLength(0)
    expect(screen.queryByTestId('comments')).toBeNull()
    expect(screen.queryByTestId('submit')).toBeNull()
  }

  it('sent: no way to edit', () => {
    open('sent')
    expect(screen.getByText('Sent to the office')).toBeTruthy()
    expect(screen.queryByTestId('keep-editing')).toBeNull()
    noEditing()
  })

  it('waiting: says what is still going and can be taken back', async () => {
    open('waiting', { waitingFor: { answers: 0, photos: 2, voice: 1 } })
    expect(screen.getByText('Still to go: 2 photos, 1 voice note.')).toBeTruthy()
    noEditing()
    await press('keep-editing')
    expect(store.withdraw).toHaveBeenCalled()
    expect(mockRouter.dismissTo).toHaveBeenCalledWith({
      pathname: '/survey/[id]',
      params: { id: 's1' },
    })
  })

  it('waiting: says so when it has already gone', async () => {
    store.withdraw = jest.fn(async () => false)
    open('waiting')
    await press('keep-editing')
    expect(screen.getByText('It has already gone, so it cannot be changed.')).toBeTruthy()
    expect(mockRouter.dismissTo).not.toHaveBeenCalled()
  })

  it('stuck: gives the reason and tries again', async () => {
    open('stuck', { reason: 'The photo could not be read.' })
    expect(screen.getByText('The photo could not be read.')).toBeTruthy()
    expect(screen.getByTestId('keep-editing')).toBeTruthy()
    await press('try-again')
    expect(mockSyncNow).toHaveBeenCalled()
  })

  it('moment: never claims sent early, then turns to sent by itself', () => {
    mockParams = { id: 's1', moment: '1' }
    mockSync = 'syncing'
    open('waiting')
    expect(screen.getByText('Sending to the office')).toBeTruthy()
    expect(screen.queryByText('Sent to the office')).toBeNull()
    act(() => {
      store.submission = { ...store.submission, state: 'sent' }
      emit()
    })
    expect(screen.getByText('Sent to the office')).toBeTruthy()
    fireEvent.press(screen.getByTestId('moment-done'))
    expect(mockRouter.dismissTo).toHaveBeenCalledWith('/')
  })

  it('moment: offline says it is saved', () => {
    mockParams = { id: 's1', moment: '1' }
    mockSync = 'offline'
    open('waiting')
    expect(screen.getByText('Saved. It will send when you have signal')).toBeTruthy()
  })

  it('moment: rejected goes to Check', () => {
    mockParams = { id: 's1', moment: '1' }
    open('rejected')
    expect(mockRedirect).toHaveBeenCalledWith({
      pathname: '/survey/[id]/[stage]',
      params: { id: 's1', stage: 'check' },
    })
  })

  it('control: an editable Check screen does have the controls the sent screen must not', () => {
    show()
    expect(() => noEditing()).toThrow()
  })
})

test('the plan thumbnail bands the walls that have work on them, and only those', async () => {
  const wall = (id: string, side: 'front' | 'back') => ({
    id,
    side,
    label: id,
    length_m: 4,
    skirting_length: 4,
    affected: [],
    has_wallpaper: false,
    radiators: 0,
    sockets: 0,
    readings: [],
  })
  store.capture = ready({
    rooms: [
      room({
        issues: ['damp'],
        walls: [wall('a', 'front'), wall('b', 'back')] as CaptureRoom['walls'],
        work: {
          'damp.membrane': {
            on: true,
            wall_ids: ['a'],
            values: {},
            source: {},
          },
        } as CaptureRoom['work'],
      }),
    ],
  })
  await show()
  const band = (id: string) => screen.queryByTestId(`band-${id}`, { includeHiddenElements: true })
  expect(band('a')).toBeTruthy()
  expect(band('b')).toBeNull()
})
