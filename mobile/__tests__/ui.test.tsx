import { act, fireEvent, render, screen } from '@testing-library/react-native'
import {
  Button,
  Card,
  IconButton,
  IssueBadge,
  Numeral,
  ProgressRing,
  Rise,
  SegmentedControl,
  StepDashes,
  SyncDisc,
  haptics,
  StatusChip,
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
import { Check } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { Stepper } from '@/components/capture/Stepper'
import { contrast, palette, size, textPairs } from '@/theme'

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

  it('commits undefined after a long press on delete', () => {
    const { onCommit, press } = setup({ value: 3 })
    fireEvent(screen.getByTestId('numberpad-key-del'), 'longPress')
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

describe('NumberPad extras', () => {
  const pad = (max?: number) =>
    render(<NumberPad visible title="Wall length" unit="m" value={12.5} max={max} onCommit={jest.fn()} onClose={jest.fn()} />)

  it('clears the whole value on a long press, and from the accessibility action', () => {
    pad()
    fireEvent(screen.getByTestId('numberpad-key-del'), 'longPress')
    expect(screen.getByLabelText('Not entered, m')).toBeTruthy()
    fireEvent.press(screen.getByTestId('numberpad-key-7'))
    expect(screen.getByLabelText('7 m')).toBeTruthy()
    fireEvent(screen.getByTestId('numberpad-key-del'), 'accessibilityAction', { nativeEvent: { actionName: 'clear' } })
    expect(screen.getByLabelText('Not entered, m')).toBeTruthy()
  })

  it('warns when refused and drops the message at the next key', () => {
    const warn = jest.spyOn(haptics, 'warn')
    pad(5)
    fireEvent.press(screen.getByTestId('numberpad-done'))
    fireEvent.press(screen.getByTestId('numberpad-done'))
    expect(screen.getByRole('alert')).toHaveTextContent('Enter 5 or less')
    expect(warn).toHaveBeenCalledTimes(2)
    fireEvent.press(screen.getByTestId('numberpad-key-4'))
    expect(screen.queryByRole('alert')).toBeNull()
    warn.mockRestore()
  })
})

describe('ProgressRing', () => {
  it('says how far along it is in both sizes', () => {
    render(
      <>
        <ProgressRing done={2} total={5} />
        <ProgressRing done={5} total={5} size="small" />
      </>
    )
    expect(screen.getByLabelText('2 of 5 done').props.accessibilityValue).toEqual({ min: 0, max: 5, now: 2 })
    expect(screen.getByText('of 5')).toBeTruthy()
    expect(screen.getByLabelText('5 of 5 done')).toBeTruthy()
    // Complete shows a tick, not the count
    expect(screen.queryByText('5')).toBeNull()
  })

  it('StepDashes reads as one position', () => {
    render(<StepDashes total={5} current={1} done={[true, false, false, false, false]} />)
    expect(screen.getByLabelText('Step 2 of 5')).toBeTruthy()
  })
})

describe('SegmentedControl', () => {
  it('reports a change and marks the chosen tab', () => {
    const onChange = jest.fn()
    render(
      <SegmentedControl
        testID="seg"
        value="today"
        onChange={onChange}
        options={[
          { value: 'today', label: 'Today' },
          { value: 'all', label: 'All', count: 3 },
        ]}
      />
    )
    expect(screen.getByTestId('seg-today').props.accessibilityState).toEqual({ selected: true })
    fireEvent.press(screen.getByTestId('seg-today'))
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.press(screen.getByRole('tab', { name: 'All, 3' }))
    expect(onChange).toHaveBeenCalledWith('all')
  })
})

describe('Stepper', () => {
  it('steps within its bounds and stops at them', () => {
    const onChange = jest.fn()
    const stepper = (value: number) => <Stepper label="Sockets" value={value} max={2} onChange={onChange} />
    const view = render(stepper(0))
    fireEvent.press(screen.getByLabelText('Fewer Sockets'))
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.press(screen.getByLabelText('More Sockets'))
    expect(onChange).toHaveBeenLastCalledWith(1)
    view.rerender(stepper(2))
    fireEvent.press(screen.getByLabelText('More Sockets'))
    expect(onChange).toHaveBeenCalledTimes(1)
    fireEvent.press(screen.getByLabelText('Fewer Sockets'))
    expect(onChange).toHaveBeenLastCalledWith(1)
  })
})

describe('Stepper layout', () => {
  it('gives the capsule a width of its own, so the label keeps the rest of the row', () => {
    render(<Stepper label="Sockets" value={0} onChange={jest.fn()} testID="s" />)
    let node = screen.getByTestId('s-plus').parent
    while (node && StyleSheet.flatten(node.props.style)?.flexShrink !== 0) node = node.parent
    const capsule = StyleSheet.flatten(node!.props.style)
    expect(capsule.flexShrink).toBe(0)
    expect(capsule.width).toBeGreaterThanOrEqual(size.capsule.side * 3)
    expect(capsule.width).toBeLessThan(size.capsule.side * 4)
  })
})

describe('sync forms', () => {
  const background = () => {
    const styles: { backgroundColor?: string }[] = []
    const walk = (node: ReturnType<typeof screen.toJSON>) => {
      if (!node || Array.isArray(node)) return
      styles.push(StyleSheet.flatten(node.props.style) ?? {})
      node.children?.forEach((c) => typeof c !== 'string' && walk(c))
    }
    walk(screen.toJSON())
    return styles.map((s) => s.backgroundColor).filter(Boolean)
  }

  it('has no fill when everything is sent, and a pill otherwise', () => {
    const view = render(<SyncPill state="synced" waiting={0} />)
    expect(background()).toEqual([palette.light.tone.green.solid])
    view.rerender(<SyncPill state="waiting" waiting={2} />)
    expect(background()).toContain(palette.light.accentSoft)
    view.rerender(<SyncPill state="attention" waiting={1} />)
    expect(background()).toContain(palette.light.tone.amber.soft)
  })

  it('pins a disc only while there is something to say', () => {
    const view = render(<SyncDisc state="synced" waiting={0} />)
    expect(screen.queryByTestId('sync-disc')).toBeNull()
    view.rerender(<SyncDisc state="offline" waiting={3} />)
    expect(screen.getByLabelText('Saved on this phone · 3 waiting for signal')).toBeTruthy()
  })
})

describe('Numeral', () => {
  it('reads as one figure with its unit, before and after a change', () => {
    const view = render(<Numeral value="3.45" unit="m" />)
    expect(screen.getByLabelText('3.45 m')).toBeTruthy()
    expect(screen.getByText('3.45')).toBeTruthy()
    view.rerender(<Numeral value="4" unit="%" />)
    expect(screen.getByLabelText('4%')).toBeTruthy()
    expect(screen.getByText('4')).toBeTruthy()
    expect(screen.queryByText('3.45')).toBeNull()
  })
})

describe('new primitives', () => {
  it('render and respond', () => {
    const onPress = jest.fn()
    render(
      <Rise index={0}>
        <Card variant="hero" onPress={onPress} testID="hero">
          <IconButton icon={Check} label="Back" variant="hero" onPress={onPress} />
          <StatusChip label="Sent" icon={Check} tone="green" />
          <IssueBadge issue="timber_decay" />
        </Card>
      </Rise>
    )
    fireEvent.press(screen.getByLabelText('Back'))
    fireEvent.press(screen.getByTestId('hero'))
    expect(onPress).toHaveBeenCalledTimes(2)
    expect(screen.getByText('T')).toBeTruthy()
    expect(screen.getByLabelText('Timber')).toBeTruthy()
  })
})

describe('contrast', () => {
  it.each(['light', 'dark'] as const)('%s text pairs meet AA', (scheme) => {
    const failures = textPairs(palette[scheme])
      .filter((p) => contrast(p.fg, p.bg) < p.min)
      .map((p) => `${p.name}: ${contrast(p.fg, p.bg).toFixed(2)} < ${p.min}`)
    expect(failures).toEqual([])
  })

  it('rejects white on the brand blue, which is why buttons use the darker fill', () => {
    expect(contrast(palette.light.onAccent, palette.light.accent)).toBeLessThan(4.5)
    expect(contrast(palette.light.onAccent, palette.light.accentFill)).toBeGreaterThanOrEqual(4.5)
  })

  it('composites a translucent colour before measuring it', () => {
    expect(contrast('rgba(0,0,0,0.5)', '#FFFFFF')).toBeCloseTo(contrast('#808080', '#FFFFFF'), 1)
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

  it('Screen takes back the gap of a child that draws nothing', () => {
    const Nothing = () => null
    render(
      <Screen title="Today">
        <Nothing />
      </Screen>
    )
    const view = () => screen.UNSAFE_getByType(Rise).findAll((n) => typeof n.props.onLayout === 'function')[0]
    fireEvent(view(), 'layout', { nativeEvent: { layout: { height: 0 } } })
    expect(StyleSheet.flatten(view().props.style).marginTop).toBe(-16)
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
