import { act, fireEvent, render, screen } from '@testing-library/react-native'
import {
  Button,
  NumberPad,
  Screen,
  SwitchCard,
  SyncPill,
  Text,
  ToastProvider,
  parseKeypad,
  pressKey,
  rangeError,
  syncText,
  useToast,
  type KeypadKey,
} from '@/components/ui'
import { contrast, palette, textPairs } from '@/theme'

const type = (keys: string, decimals = 2) =>
  [...keys].reduce((t, k) => pressKey(t, (k === '<' ? 'del' : k) as KeypadKey, decimals), '')

describe('keypad', () => {
  it('has no leading zeros, one point and limited places', () => {
    expect(type('007')).toBe('7')
    expect(type('.5')).toBe('0.5')
    expect(type('1..2.3')).toBe('1.23')
    expect(type('1.239')).toBe('1.23')
    expect(type('1.5', 0)).toBe('15')
    expect(type('12<')).toBe('1')
  })

  it('keeps empty distinct from zero', () => {
    expect(parseKeypad(type('5<'))).toBeUndefined()
    expect(parseKeypad(type('0'))).toBe(0)
  })

  it('reports out of range values only', () => {
    expect(rangeError(undefined, 1, 5)).toBeUndefined()
    expect(rangeError(3, 1, 5)).toBeUndefined()
    expect(rangeError(9, 1, 5)).toBe('Enter a value from 1 to 5')
    expect(rangeError(0, 1)).toBe('Enter 1 or more')
  })
})

describe('NumberPad', () => {
  const setup = (props: { value?: number; max?: number } = {}) => {
    const onCommit = jest.fn()
    const onClose = jest.fn()
    render(<NumberPad visible title="Wall length" unit="m" onCommit={onCommit} onClose={onClose} {...props} />)
    const press = (id: string) => fireEvent.press(screen.getByTestId(`numberpad-${id}`))
    return { onCommit, onClose, press }
  }

  it('commits the typed number, replacing a prefilled value', () => {
    const { onCommit, onClose, press } = setup({ value: 9 })
    ;['key-4', 'key-.', 'key-5', 'done'].forEach(press)
    expect(onCommit).toHaveBeenCalledWith(4.5)
    expect(onClose).toHaveBeenCalled()
  })

  it('commits undefined after Clear', () => {
    const { onCommit, press } = setup({ value: 3 })
    press('clear')
    press('done')
    expect(onCommit).toHaveBeenCalledWith(undefined)
  })

  it('shows a message and does not commit out of range', () => {
    const { onCommit, press } = setup({ max: 5 })
    press('key-8')
    press('done')
    expect(screen.getByText('Enter 5 or less')).toBeTruthy()
    expect(onCommit).not.toHaveBeenCalled()
  })
})

describe('contrast', () => {
  it.each(['light', 'dark'] as const)('%s text pairs meet AA', (scheme) => {
    const failures = textPairs(palette[scheme])
      .filter((p) => contrast(p.fg, p.bg) < p.min)
      .map((p) => `${p.name}: ${contrast(p.fg, p.bg).toFixed(2)} < ${p.min}`)
    expect(failures).toEqual([])
  })

  it('calculator rejects a pair that is too faint', () => {
    expect(contrast('#000000', '#FFFFFF')).toBeCloseTo(21, 1)
    expect(contrast('#9AA6B8', '#FFFFFF')).toBeLessThan(4.5)
  })
})

describe('Button', () => {
  it('fires when enabled and not when disabled or loading', () => {
    const onPress = jest.fn()
    const { rerender } = render(<Button label="Save" onPress={onPress} disabled />)
    fireEvent.press(screen.getByRole('button'))
    rerender(<Button label="Save" onPress={onPress} loading />)
    fireEvent.press(screen.getByRole('button'))
    expect(onPress).not.toHaveBeenCalled()
    rerender(<Button label="Save" onPress={onPress} />)
    fireEvent.press(screen.getByRole('button'))
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  it('never lets its label be re-parented when loading ends', () => {
    // Fabric flattens a plain view when its opacity returns to 1; on Android that
    // re-parenting tore down the whole app when it met a screen change (sign in)
    render(<Button label="Save" onPress={jest.fn()} loading testID="b" />)
    const row = screen.getByTestId('b').children[0] as { props: { collapsable?: boolean } }
    expect(row.props.collapsable).toBe(false)
  })
})

describe('Toast', () => {
  afterEach(() => jest.useRealTimers())

  function Trigger({ onUndo }: { onUndo: () => void }) {
    const toast = useToast()
    return (
      <Button label="Remove" onPress={() => toast.show({ message: 'Room removed', actionLabel: 'Undo', onAction: onUndo })} />
    )
  }

  const open = (onUndo: () => void) => {
    jest.useFakeTimers()
    render(
      <ToastProvider>
        <Trigger onUndo={onUndo} />
      </ToastProvider>
    )
    fireEvent.press(screen.getByRole('button', { name: 'Remove' }))
  }

  it('runs the action at most once', () => {
    const onUndo = jest.fn()
    open(onUndo)
    const action = screen.getByTestId('toast-action')
    act(() => {
      fireEvent.press(action)
      fireEvent.press(action)
    })
    expect(onUndo).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('Room removed')).toBeNull()
  })

  it('leaves by itself after six seconds', () => {
    open(jest.fn())
    act(() => jest.advanceTimersByTime(5900))
    expect(screen.getByText('Room removed')).toBeTruthy()
    act(() => jest.advanceTimersByTime(200))
    expect(screen.queryByText('Room removed')).toBeNull()
  })
})

describe('SyncPill', () => {
  it.each([
    ['synced', 0, 'All sent to the office'],
    ['syncing', 2, 'Sending…'],
    ['offline', 3, 'Saved on this phone · 3 waiting for signal'],
    ['waiting', 2, 'Saved on this phone · 2 to send'],
    ['offline', 0, 'Offline · everything is saved'],
    ['attention', 1, '1 needs attention'],
    ['attention', 2, '2 need attention'],
    ['signed_out', 4, 'Sign in to send · 4 waiting'],
  ] as const)('%s %i', (state, n, text) => {
    expect(syncText(state, n)).toBe(text)
    render(<SyncPill state={state} waiting={n} />)
    expect(screen.getByText(text)).toBeTruthy()
  })
})

describe('layout primitives', () => {
  it('Screen renders without a navigator', () => {
    render(
      <Screen title="Today" footer={<Button label="Start" onPress={jest.fn()} />}>
        <Text>Body</Text>
      </Screen>
    )
    expect(screen.getByRole('header', { name: 'Today' })).toBeTruthy()
    expect(screen.getByText('Body')).toBeTruthy()
  })

  it('SwitchCard hides children when off and keeps the summary', () => {
    const onValueChange = jest.fn()
    const card = (value: boolean) => (
      <SwitchCard title="Damp" value={value} onValueChange={onValueChange} offSummary="2 walls kept">
        <Text>Walls</Text>
      </SwitchCard>
    )
    const { rerender } = render(card(false))
    expect(screen.queryByText('Walls')).toBeNull()
    expect(screen.getByText('2 walls kept')).toBeTruthy()
    fireEvent.press(screen.getByRole('switch', { name: 'Damp' }))
    expect(onValueChange).toHaveBeenCalledWith(true)
    rerender(card(true))
    expect(screen.getByText('Walls')).toBeTruthy()
  })
})
