// The second look is advice: it never touches what stops a survey being submitted.
import { fromLegacy } from '@core'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { Check } from '../components/stages/Check'
import { ToastProvider } from '../components/ui'
import { resetStore, store } from './helpers/capture'

const mockReview = jest.fn()
let mockPending: { roomId?: string; count: number }[] = []
jest.mock('expo-router', () => ({
  router: { push: jest.fn() },
  Redirect: () => null,
  Stack: { Screen: () => null },
  useLocalSearchParams: () => ({ id: 's1' }),
}))
jest.mock('@/lib/app', () => ({
  ...jest.requireActual('./helpers/capture').appMock(),
  useSyncStatus: () => ({ state: 'synced', waiting: 0, blocked: [], syncNow: jest.fn() }),
}))
jest.mock('@/lib/talk', () => ({
  useAssistant: () => ({ review: mockReview }),
  usePendingProposals: () => mockPending,
}))
jest.mock('@/components/survey/SyncStatus', () => ({ SyncStatus: () => null }))

const press = async (testID: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID))
  })
}
const show = () =>
  render(
    <ToastProvider>
      <Check id="s1" />
    </ToastProvider>
  )
const submitDisabled = () => screen.getByTestId('submit').props.accessibilityState?.disabled

beforeEach(() => {
  resetStore()
  store.capture = fromLegacy({}, [])
  mockPending = []
})

test('lists notes without changing what submit needs', async () => {
  mockReview.mockResolvedValue({ ok: true, notes: [{ text: 'No photograph of the cellar.' }] })
  await show()
  const before = submitDisabled()
  await press('second-look-button')
  screen.getByText('No photograph of the cellar.')
  expect(submitDisabled()).toBe(before)
})

test('says when nothing stood out, and returns to rest without signal', async () => {
  mockReview.mockResolvedValueOnce({ ok: false, reason: 'offline' }).mockResolvedValue({ ok: true, notes: [] })
  await show()
  await press('second-look-button')
  screen.getByText('No signal. A second look needs a connection.')
  await press('second-look-button')
  screen.getByText('Nothing stood out.')
})

test('mentions suggestions still to check', async () => {
  mockPending = [{ count: 2 }]
  await show()
  screen.getByText('Whole property: 2 suggestions to check')
})
