// The meter photograph: nothing is used until the surveyor says the figure is right.
import { act, fireEvent, render, screen } from '@testing-library/react-native'
import { cropRect, fitWithin, frameIn, LONGEST_SIDE } from '../components/meter/crop'
import { MeterCamera } from '../components/meter/MeterCamera'
import { NumberPad, ToastProvider } from '../components/ui'

const mockRead = jest.fn()
jest.mock('@/lib/talk', () => ({ useAssistant: () => ({ readMeter: mockRead }) }))
jest.mock('../components/meter/cropPhoto', () => ({ cropPhoto: async () => 'file:///crop.jpg' }))
jest.mock('expo-camera', () => {
  const { useImperativeHandle } = jest.requireActual('react')
  return {
    useCameraPermissions: () => [{ granted: true, canAskAgain: true }, jest.fn()],
    CameraView: ({ ref }: { ref: unknown }) => {
      useImperativeHandle(ref, () => ({ takePictureAsync: async () => ({ uri: 'file:///shot.jpg' }) }))
      return null
    },
  }
})

const press = async (testID: string) => {
  await act(async () => {
    fireEvent.press(screen.getByTestId(testID))
  })
}
const onCommit = jest.fn()
const onClose = jest.fn()

const pad = () =>
  render(
    <ToastProvider>
      <NumberPad
        visible
        title="Reading"
        unit="%"
        value={undefined}
        decimals={1}
        min={0}
        max={100}
        onCommit={onCommit}
        onClose={onClose}
        camera={(actions) => <MeterCamera surveyId="s1" unit="%" {...actions} />}
        testID="pad"
      />
    </ToastProvider>
  )

const photograph = async () => {
  await press('pad-camera')
  await press('meter-shutter')
}

beforeEach(() => {
  jest.clearAllMocks()
  mockRead.mockResolvedValue({ ok: true, value: 24, confidence: 'high' })
})

test('commits the figure, marked as read, only once it is confirmed', async () => {
  await pad()
  await photograph()
  screen.getByText('Is this right?')
  expect(onCommit).not.toHaveBeenCalled()
  await press('meter-use')
  expect(onCommit.mock.calls).toEqual([[24, 'ai']])
  expect(onClose).toHaveBeenCalled()
})

test('closing on the result commits nothing', async () => {
  await pad()
  await photograph()
  await press('meter-close')
  expect(onCommit).not.toHaveBeenCalled()
  expect(screen.queryByTestId('meter')).toBeNull()
})

test('a figure changed by hand is no longer marked as read', async () => {
  await pad()
  await photograph()
  await press('meter-change')
  await press('pad-key-3')
  await press('pad-done')
  expect(onCommit.mock.calls).toEqual([[3]])
})

test('a figure out of range is refused like a typed one', async () => {
  mockRead.mockResolvedValue({ ok: true, value: 240, confidence: 'low' })
  await pad()
  await photograph()
  screen.getByText('Not certain. Check it against the display.')
  await press('meter-use')
  expect(onCommit).not.toHaveBeenCalled()
  screen.getByText('Enter a value from 0 to 100')
})

test.each([
  [{ ok: true, value: null, confidence: 'low' }, 'No number could be read'],
  [{ ok: false, reason: 'offline' }, 'No signal. Type it instead.'],
  [{ ok: false, reason: 'unavailable' }, 'Could not read it just now.'],
])('says why when nothing is read: %o', async (reply, message) => {
  mockRead.mockResolvedValue(reply)
  await pad()
  await photograph()
  expect(screen.getAllByText(message).length).toBeGreaterThan(0)
  expect(screen.queryByTestId('meter-use')).toBeNull()
  await press('meter-type')
  expect(screen.queryByTestId('meter')).toBeNull()
  expect(onCommit).not.toHaveBeenCalled()
})

describe('cropping to the viewfinder', () => {
  const design = { width: 280, height: 140 }

  test.each([
    ['portrait', { width: 400, height: 800 }, { width: 3000, height: 4000 }],
    ['landscape', { width: 800, height: 360 }, { width: 4000, height: 3000 }],
  ])('%s: keeps the frame and a margin, centred as the preview showed it', (_, seen, image) => {
    const frame = frameIn(seen, design, 20)
    const rect = cropRect(seen, frame, image)
    const scale = Math.max(seen.width / image.width, seen.height / image.height)
    expect(rect.width).toBeCloseTo((frame.width * 1.5) / scale, -1)
    expect(rect.height).toBeCloseTo((frame.height * 1.5) / scale, -1)
    // Horizontal centres agree
    expect(rect.x + rect.width / 2).toBeCloseTo(image.width / 2, -1)
    expect(rect.x).toBeGreaterThanOrEqual(0)
    expect(rect.y + rect.height).toBeLessThanOrEqual(image.height)
  })

  test('never reaches past the photograph', () => {
    const rect = cropRect({ width: 300, height: 300 }, { x: 0, y: 0, width: 300, height: 300 }, { width: 1000, height: 1000 })
    expect(rect).toEqual({ x: 0, y: 0, width: 1000, height: 1000 })
  })

  test('brings the long side down to the limit', () => {
    expect(fitWithin({ width: 2000, height: 900 })).toEqual({ width: LONGEST_SIDE })
    expect(fitWithin({ width: 900, height: 2000 })).toEqual({ height: LONGEST_SIDE })
    expect(fitWithin({ width: 800, height: 400 })).toBeUndefined()
  })
})
