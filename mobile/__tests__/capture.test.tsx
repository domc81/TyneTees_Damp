import { act, fireEvent, render, screen, within } from '@testing-library/react-native'
import { useState } from 'react'
import { Modal, Text } from 'react-native'
import { createDraft, DRAFT_DELAY_MS } from '../components/capture/useDraft'
import { formatNumber } from '../components/capture/format'
import { NumberPad, Sheet, ToastProvider, useToast } from '../components/ui'
import { parseKeypad, pressKey } from '../components/ui/keypad'

const commaLocale = () =>
  jest
    .spyOn(Intl.NumberFormat.prototype, 'formatToParts')
    .mockReturnValue([{ type: 'decimal', value: ',' }] as Intl.NumberFormatPart[])

beforeEach(() => jest.useFakeTimers())
afterEach(() => jest.restoreAllMocks())

describe('NumberPad', () => {
  it('shows the device decimal mark and keeps a number', () => {
    commaLocale()
    const commit = jest.fn()
    render(<NumberPad visible title="Length" unit="m" onCommit={commit} onClose={() => {}} />)
    expect(screen.getByText(',')).toBeTruthy()
    for (const key of ['4', '.', '5']) fireEvent.press(screen.getByTestId(`numberpad-key-${key}`))
    expect(screen.getByTestId('numberpad-value')).toHaveTextContent('4,5')
    fireEvent.press(screen.getByTestId('numberpad-done'))
    expect(commit).toHaveBeenCalledWith(4.5)
    expect(formatNumber(2.4)).toBe('2,4')
    expect(parseKeypad('2,40')).toBe(2.4)
  })

  it('takes a negative number when signed', () => {
    const commit = jest.fn()
    render(<NumberPad visible signed decimals={0} title="Temperature" unit="°C" onCommit={commit} onClose={() => {}} />)
    for (const key of ['±', '3']) fireEvent.press(screen.getByTestId(`numberpad-key-${key}`))
    fireEvent.press(screen.getByTestId('numberpad-done'))
    expect(commit).toHaveBeenCalledWith(-3)
    expect(pressKey('-3', '±', 0)).toBe('3')
    expect(parseKeypad('-')).toBeUndefined()
  })

  it('moves on to the next measurement without closing', () => {
    const got: unknown[] = []
    function Chain() {
      const [step, setStep] = useState(0)
      return (
        <NumberPad
          visible
          title={['Length', 'Width'][step]}
          unit="m"
          onCommit={(v) => got.push(v)}
          onNext={() => setStep(1)}
          onClose={() => got.push('closed')}
        />
      )
    }
    render(<Chain />)
    fireEvent.press(screen.getByTestId('numberpad-key-4'))
    fireEvent.press(screen.getByTestId('numberpad-next'))
    expect(screen.getByTestId('numberpad-value')).toHaveTextContent('0')
    expect(screen.getByLabelText('Not entered, m')).toBeTruthy()
    expect(got).toEqual([4])
  })
})

describe('draft', () => {
  const make = (initial: string) => {
    const saved: string[] = []
    const draft = createDraft(initial)
    draft.bind((v) => saved.push(v))
    return { draft, saved }
  }

  it('keeps both the typing and a transcript that arrives during it', () => {
    const { draft, saved } = make('Old.')
    draft.set('Old. Typing')
    draft.receive('Old.\nSpoken words')
    expect(draft.get()).toBe('Old. Typing\nSpoken words')
    jest.advanceTimersByTime(DRAFT_DELAY_MS)
    expect(saved).toEqual(['Old. Typing\nSpoken words'])
  })

  it('ignores its own saves coming back late, and takes a change when idle', () => {
    const { draft } = make('')
    draft.set('a')
    draft.flush()
    draft.set('ab')
    draft.receive('a')
    expect(draft.get()).toBe('ab')
    draft.flush()
    draft.receive('ab')
    draft.receive('ab\nmore')
    expect(draft.get()).toBe('ab\nmore')
  })

  it('adds words appended on top of a save not yet seen', () => {
    const { draft } = make('')
    draft.set('one')
    draft.flush()
    draft.set('one two')
    draft.receive('one\nspoken')
    expect(draft.get()).toBe('one two\nspoken')
  })
})

it('shows the undo toast inside an open sheet, where it can be pressed', () => {
  const undo = jest.fn()
  function Inside() {
    const toast = useToast()
    const [open, setOpen] = useState(true)
    return (
      <Sheet visible={open} onClose={() => setOpen(false)} title="Sheet" testID="sheet">
        <NumberPad visible={false} title="x" unit="m" onCommit={() => {}} onClose={() => {}} />
        <Text onPress={() => toast.show({ message: 'Removed', actionLabel: 'Undo', onAction: undo })}>remove</Text>
      </Sheet>
    )
  }
  render(
    <ToastProvider>
      <Inside />
    </ToastProvider>
  )
  fireEvent.press(screen.getByText('remove'))
  const modal = screen.UNSAFE_getByType(Modal)
  expect(within(modal).getByText('Removed')).toBeTruthy()
  expect(screen.getAllByTestId('toast').length).toBeGreaterThan(0)
  act(() => void fireEvent.press(within(modal).getByTestId('toast-action')))
  expect(undo).toHaveBeenCalled()
})
