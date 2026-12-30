// Talking a room through: the button, the tray and the cards. lib/talk is stood in for.
import type { CaptureRoom } from '@core'
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { PendingRow, TalkButton, TalkProvider, TalkTray } from '../components/talk'
import { ToastProvider } from '../components/ui'
import type { PendingProposal, TalkPhase } from '../lib/talk'

const mockTalk = {
  phase: 'idle' as TalkPhase,
  seconds: 0,
  level: 0,
  proposals: [] as PendingProposal[],
  start: jest.fn(),
  stop: jest.fn(async () => {}),
  cancel: jest.fn(async () => {}),
  retry: jest.fn(async () => {}),
  discard: jest.fn(async () => {}),
  accept: jest.fn(),
  dismiss: jest.fn(async (_ids: string[]) => {}),
}

jest.mock('@/lib/talk', () => ({ useTalk: () => ({ ...mockTalk }) }))

const room: CaptureRoom = {
  id: 'r1',
  name: 'Lounge',
  floor_level: 'ground',
  shape: { length_m: 4, width_m: 3 },
  walls: [{ id: 'w1', label: 'Front wall', length_m: 4, readings: [] } as never],
  issues: ['damp'],
  findings: {},
  work: {},
}

const reading = (n: number): PendingProposal => ({
  id: `p${n}`,
  proposal: { kind: 'reading', roomId: 'r1', wallId: 'w1', height_m: 0.3, value: 20 + n, quote: `quote ${n}` },
  text: {
    overline: 'Front wall',
    title: 'Moisture reading',
    value: { value: String(20 + n), unit: '%' },
    replaces: n === 1 ? 'Now: 18%' : undefined,
  },
})

const view = () => (
  <ToastProvider>
    <TalkProvider surveyId="s1" roomId="r1" room={room}>
      <PendingRow />
      <TalkTray />
      <TalkButton />
    </TalkProvider>
  </ToastProvider>
)

const flush = () => act(async () => {})
let screenTree: Awaited<ReturnType<typeof render>>
const show = async () => {
  screenTree = await render(view())
}
const update = async (patch: Partial<typeof mockTalk>) => {
  Object.assign(mockTalk, patch)
  await act(async () => {
    await screenTree.rerender(view())
  })
}
const event = async (name: string, testID = 'talk') => {
  await act(async () => {
    fireEvent(screen.getByTestId(testID), name)
  })
}
const wait = (ms: number) => act(async () => void jest.advanceTimersByTime(ms))
const press = async (testID: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID))
  })
}

beforeEach(() => {
  jest.useFakeTimers()
  jest.clearAllMocks()
  Object.assign(mockTalk, { phase: 'idle', proposals: [] })
  mockTalk.start.mockResolvedValue('ok')
  mockTalk.accept.mockImplementation(async (ids: string[]) => ({ added: ids.length, skipped: 0 }))
})
afterEach(() => jest.useRealTimers())

describe('the microphone', () => {
  test('holding records and letting go finishes', async () => {
    await show()
    await event('pressIn')
    expect(mockTalk.start).toHaveBeenCalledTimes(1)
    await update({ phase: 'recording' })
    screen.getByText('Listening… let go to finish')
    await wait(900)
    await event('pressOut')
    expect(mockTalk.stop).toHaveBeenCalledTimes(1)
    expect(mockTalk.cancel).not.toHaveBeenCalled()
  })

  test('a quick tap leaves it on until Finish', async () => {
    await show()
    await event('pressIn')
    await wait(100)
    await event('pressOut')
    expect(mockTalk.stop).not.toHaveBeenCalled()
    await update({ phase: 'recording' })
    screen.getByText('Listening… tap to finish')
    await press('talk-finish')
    expect(mockTalk.stop).toHaveBeenCalledTimes(1)
  })

  test('letting go before the microphone is on cancels it', async () => {
    let started: (result: string) => void = () => {}
    mockTalk.start.mockReturnValue(new Promise((resolve) => (started = resolve)))
    await show()
    await event('pressIn')
    await wait(900)
    await event('pressOut')
    await act(async () => started('ok'))
    expect(mockTalk.cancel).toHaveBeenCalledTimes(1)
    expect(mockTalk.stop).not.toHaveBeenCalled()
  })

  test('says so when the microphone is blocked', async () => {
    mockTalk.start.mockResolvedValue('blocked')
    await show()
    await event('pressIn')
    await event('pressOut')
    await flush()
    screen.getByText('The app needs the microphone to hear you.')
    screen.getByText('Open settings')
  })
})

describe('the suggestions', () => {
  const open = async (proposals: PendingProposal[]) => {
    mockTalk.proposals = proposals
    await show()
    await press('pending-suggestions')
  }

  test('show what was said and write nothing until asked', async () => {
    await open([reading(1), reading(2)])
    screen.getByText('“quote 1”')
    screen.getByText('Now: 18%')
    screen.getByLabelText('Add moisture reading 21 %, front wall')
    expect(screen.queryByTestId('proposals-add-all')).toBeNull()
    expect(mockTalk.accept).not.toHaveBeenCalled()
    expect(mockTalk.dismiss).not.toHaveBeenCalled()
  })

  test('Add and Not this act on that card only', async () => {
    await open([reading(1), reading(2)])
    await press('add-p1')
    expect(mockTalk.accept.mock.calls).toEqual([[['p1']]])
    await update({ proposals: [reading(2)] })
    await press('dismiss-p2')
    expect(mockTalk.dismiss.mock.calls).toEqual([[['p2']]])
    expect(mockTalk.accept).toHaveBeenCalledTimes(1)
    screen.getByText('1 added to Lounge')
  })

  test('Add all appears for three or more and takes them all', async () => {
    await open([reading(1), reading(2), reading(3)])
    await press('proposals-add-all')
    expect(mockTalk.accept.mock.calls).toEqual([[['p1', 'p2', 'p3']]])
    screen.getByText('3 added to Lounge')
  })

  test('open by themselves when they arrive after talking', async () => {
    await show()
    await update({ phase: 'thinking' })
    screen.getByText('Working out what you said')
    await update({ phase: 'idle', proposals: [reading(1)] })
    screen.getByText('Check these')
  })
})
