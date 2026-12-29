import { fromLegacy, type CaptureV2 } from '@core'
import { act, fireEvent, screen, waitFor } from '@testing-library/react-native'
import { renderRouter } from 'expo-router/testing-library'
import type { JobEntry } from '../lib/repo'
import { surveyStages } from '../lib/stages'

const mockSignIn = jest.fn()
const mockSignOut = jest.fn()
const mockSyncNow = jest.fn()
const mockPending = jest.fn()
const mockUnlock = jest.fn()
const mockListeners = new Set<() => void>()
let mockState: {
  status: 'signed_in' | 'signed_out' | 'expired'
  jobs: JobEntry[]
  error: string | null
  sync: 'synced' | 'signed_out' | 'offline'
  pending: number
  locked: boolean
  capture: CaptureV2
  photos: { id: string; step: string; category: string }[]
}

jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: async () => {}, hideAsync: async () => {} }))
jest.mock('expo-system-ui', () => ({ setBackgroundColorAsync: async () => {} }))
jest.mock('expo-updates', () => ({ updateId: null }))

jest.mock('@/lib/app', () => {
  const { useSyncExternalStore } = jest.requireActual('react')
  const useMock = () =>
    useSyncExternalStore(
      (l: () => void) => {
        mockListeners.add(l)
        return () => mockListeners.delete(l)
      },
      () => mockState
    )
  return {
    AppProvider: ({ children }: { children: unknown }) => children,
    useServices: () => ({ repo: { pendingCount: mockPending } }),
    useSession: () => {
      const s = useMock()
      return {
        status: s.status,
        profile: s.status === 'signed_out' ? null : { display_name: 'Sam Carr', email: 'sam@example.test' },
        pendingCount: s.pending,
        signIn: mockSignIn,
        signOut: mockSignOut,
      }
    },
    useJobs: () => {
      const s = useMock()
      return {
        jobs: s.jobs,
        loading: false,
        refreshing: false,
        lastSyncedAt: s.jobs.length ? Date.now() : null,
        error: s.error,
        refresh: jest.fn(),
      }
    },
    useSurvey: (id: string) => {
      const s = useMock()
      const job = s.jobs.find((j: JobEntry) => j.id === id) ?? null
      return {
        job,
        capture: job && s.capture,
        photos: s.photos,
        stages: job
          ? jest.requireActual('../lib/stages').surveyStages(s.capture, s.photos, !!job.survey_completed)
          : [],
        downloaded: !!job,
        loading: false,
        error: null,
        retry: jest.fn(),
        save: jest.fn(),
      }
    },
    useSyncStatus: () => {
      const s = useMock()
      return { state: s.sync, waiting: s.pending, blocked: [], syncNow: mockSyncNow }
    },
    usePhotos: () => ({ photos: [], addFromCamera: jest.fn(), addFromLibrary: jest.fn() }),
    useVoice: () => ({ recording: false, seconds: 0, level: 0, notes: [] }),
    useLock: () => {
      const s = useMock()
      return { locked: s.locked, enabled: true, available: true, unlock: mockUnlock, setEnabled: jest.fn() }
    },
  }
})

// expo-router's test harness installs its own Reanimated mock, without this hook
jest.requireMock('react-native-reanimated').useReducedMotion = () => false

const job = (
  id: string,
  name: string,
  time: string,
  { date = '2026-12-29', status = 'scheduled', ...rest }: Partial<JobEntry> & { date?: string; status?: string } = {}
) =>
  ({
    id,
    project_number: `TT-${id}`,
    client_name: name,
    customer: null,
    site_address: '1 High Street',
    site_city: 'Newcastle',
    site_postcode: 'NE1 4ST',
    survey_completed: false,
    downloaded: true,
    waiting: false,
    blockedReason: null,
    updated_at: 'u0',
    booking: { id: `b-${id}`, booking_date: date, start_time: time, end_time: null, status, notes: null },
    ...rest,
  }) as JobEntry

const FRONT = [{ id: 'p1', step: 'site_details', category: 'property_front' }]

function partDone() {
  const capture = fromLegacy({}, [])
  Object.assign(capture.site, { property_type: 'terraced', construction_type: 'brick', approx_build_year: '1920s' })
  return capture
}

function allDone() {
  const capture = partDone()
  capture.external.urgency = 'green' as never
  capture.travel = { distance_from_office: 12, num_men_travelling: 2 }
  capture.rooms = [
    { id: 'r1', name: 'Hall', floor_level: 'ground', shape: {}, walls: [], issues: [], findings: {}, work: {} },
  ]
  return capture
}

const set = (patch: Partial<typeof mockState>) =>
  act(() => {
    mockState = { ...mockState, ...patch }
    mockListeners.forEach((l) => l())
  })

const start = (initialUrl = '/', patch: Partial<typeof mockState> = {}) => {
  mockState = { ...mockState, ...patch }
  return renderRouter('./app', { initialUrl })
}

beforeEach(() => {
  jest.useFakeTimers({ now: new Date(2026, 11, 29, 8) })
  jest.clearAllMocks()
  mockListeners.clear()
  mockState = {
    status: 'signed_in',
    jobs: [job('s1', 'Ann Archer', '09:30:00')],
    error: null,
    sync: 'synced',
    pending: 0,
    locked: false,
    capture: fromLegacy({}, []),
    photos: [],
  }
  mockUnlock.mockResolvedValue(false)
  mockSyncNow.mockResolvedValue(undefined)
})

describe('sign in', () => {
  const submit = () => {
    fireEvent.changeText(screen.getByTestId('signin-email'), 'sam@example.test')
    fireEvent.changeText(screen.getByTestId('signin-password'), 'secret')
    fireEvent.press(screen.getByTestId('signin-submit'))
  }

  it.each([
    ['invalid_credentials', /do not match/],
    ['offline', /You need a connection the first time you sign in/],
    ['password_change_required', /Set your new password at ttdp.dc81.io first/],
    ['not_allowed', /cannot use the survey app/],
    ['server', /did not respond properly/],
  ])('explains %s and clears the message on typing', async (error, text) => {
    mockSignIn.mockResolvedValue({ ok: false, error })
    start('/', { status: 'signed_out' })
    submit()
    expect(await screen.findByText(text)).toBeTruthy()
    expect(mockSignIn).toHaveBeenCalledWith('sam@example.test', 'secret', { discardOther: false })
    fireEvent.changeText(screen.getByTestId('signin-password'), 'x')
    expect(screen.queryByTestId('signin-error')).toBeNull()
  })

  it('only deletes another account’s work when asked to', async () => {
    mockSignIn.mockResolvedValue({ ok: false, error: 'other_user_has_unsent', count: 3 })
    start('/', { status: 'signed_out' })
    submit()
    expect(await screen.findByText(/3 unsent changes from another account/)).toBeTruthy()
    fireEvent.press(screen.getByText('Delete them and sign in'))
    await waitFor(() =>
      expect(mockSignIn).toHaveBeenLastCalledWith('sam@example.test', 'secret', { discardOther: true })
    )
  })
})

describe('Today', () => {
  it('features the first survey of today that is neither completed nor cancelled', () => {
    start('/', {
      jobs: [
        job('a', 'Cancelled Carol', '08:00:00', { status: 'cancelled' }),
        job('b', 'Done Dave', '09:00:00', { survey_completed: true }),
        job('c', 'Next Nina', '10:00:00'),
        job('d', 'Later Liam', '14:00:00'),
      ],
    })
    expect(screen.getByTestId('today-hero')).toHaveTextContent(/Next Nina/)
    expect(screen.getByTestId('today-hero')).toHaveTextContent(/10:00 am/)
    expect(screen.queryByText('Cancelled Carol')).toBeNull()
    expect(screen.getByText('Later Liam')).toBeTruthy()
    expect(screen.getByText('Done Dave')).toBeTruthy()
  })

  it('says Start until some stage has been touched, then Continue', () => {
    start('/')
    expect(screen.getByTestId('today-start')).toHaveTextContent('Start survey')
    set({ capture: partDone() })
    expect(screen.getByTestId('today-start')).toHaveTextContent('Continue survey')
  })

  it('keeps saved surveys on screen when a refresh fails', () => {
    start('/', { error: 'No connection' })
    expect(screen.getByTestId('today-hero')).toBeTruthy()
    expect(screen.getByText(/Showing what is saved on this phone/)).toBeTruthy()
  })

  it('names the next booking when today is empty', () => {
    start('/', { jobs: [job('a', 'Ann', '09:00:00', { date: '2026-12-31' })] })
    expect(screen.getByText('Nothing booked today')).toBeTruthy()
    expect(screen.getByText('Next booking: Thursday 31 December')).toBeTruthy()
  })

  it('opens sign in from the pill when the session has expired', async () => {
    const app = start('/', { status: 'expired', sync: 'signed_out' })
    fireEvent.press(screen.getByTestId('sync-pill'))
    expect(await screen.findByTestId('signin-email')).toBeTruthy()
    expect(app.getPathname()).toBe('/sign-in')
    expect(screen.getByTestId('signin-email').props.value).toBe('sam@example.test')
    expect(screen.getByText('Sign in again to send your saved work')).toBeTruthy()
  })
})

describe('Survey home', () => {
  it.each([
    ['blank', () => fromLegacy({}, []), [], 'Start with Property'],
    ['part done', partDone, FRONT, 'Continue with Outside'],
    ['all done', allDone, FRONT, 'Check & submit'],
  ])('shows five stages and the next action when %s', (_name, capture, photos, label) => {
    start('/survey/s1', { capture: capture(), photos })
    for (const stage of surveyStages(capture(), photos)) {
      expect(screen.getByTestId(`stage-${stage.id}`)).toBeTruthy()
    }
    expect(screen.getByTestId('survey-continue')).toHaveTextContent(label)
  })

  it('lists what a stage needs and sends an unknown stage home', async () => {
    start('/survey/s1/property')
    expect(screen.getByText('Take a photo of the front of the property.')).toBeTruthy()
    const app = start('/survey/s1/nonsense')
    await waitFor(() => expect(app.getPathname()).toBe('/survey/s1'))
  })
})

describe('All surveys', () => {
  it('finds a postcode typed without its space', () => {
    start('/surveys', {
      jobs: [job('a', 'Ann Archer', '09:00:00'), job('b', 'Bob Bell', '10:00:00', { site_postcode: 'SR2 7AB' })],
    })
    fireEvent.changeText(screen.getByTestId('surveys-search'), 'sr27ab')
    expect(screen.getByText('Bob Bell')).toBeTruthy()
    expect(screen.queryByText('Ann Archer')).toBeNull()
    fireEvent.changeText(screen.getByTestId('surveys-search'), 'zzz')
    expect(screen.getByText('Nothing matches "zzz"')).toBeTruthy()
  })
})

describe('sign out', () => {
  it('is immediate with nothing waiting', () => {
    start('/account')
    fireEvent.press(screen.getByTestId('account-signout'))
    expect(mockSignOut).toHaveBeenCalled()
  })

  it('tries to send, then asks before deleting unsent work', async () => {
    mockPending.mockResolvedValue(2)
    start('/account', { pending: 2 })
    fireEvent.press(screen.getByTestId('account-signout'))
    expect(await screen.findByText('2 changes have not reached the office')).toBeTruthy()
    expect(mockSyncNow).toHaveBeenCalled()
    expect(mockSignOut).not.toHaveBeenCalled()
    fireEvent.press(screen.getByText('Sign out and delete'))
    expect(mockSignOut).toHaveBeenCalled()
  })
})

describe('lock', () => {
  it('shows no customer detail, even from a deep link', () => {
    start('/survey/s1', { locked: true })
    expect(screen.getByText('Unlock')).toBeTruthy()
    expect(screen.queryByText(/Ann Archer/)).toBeNull()
    expect(screen.queryByText(/High Street/)).toBeNull()
    expect(mockUnlock).toHaveBeenCalledTimes(1)
  })

  it('returns to the same screen once unlocked', async () => {
    const app = start('/survey/s1')
    set({ locked: true })
    expect(screen.queryByText(/Ann Archer/)).toBeNull()
    set({ locked: false })
    await waitFor(() => expect(app.getPathname()).toBe('/survey/s1'))
  })
})
