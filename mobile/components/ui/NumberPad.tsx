import { Camera, Delete } from 'lucide-react-native'
import { useEffect, useState, type ReactNode } from 'react'
import { StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useMotion, useTheme } from '@/theme'
import { Button } from './Button'
import { haptics } from './haptics'
import { IconButton } from './IconButton'
import { decimalSeparator, parseKeypad, pressKey, rangeError, toKeypadText, type KeypadKey } from './keypad'
import { Numeral } from './Numeral'
import { PressableScale } from './PressableScale'
import { Sheet } from './Sheet'
import { Text } from './Text'

export type CameraActions = {
  onUse: (value: number) => void
  onType: (value?: number) => void
  onClose: () => void
}

export type NumberPadProps = {
  visible: boolean
  title: string
  unit: string
  value?: number
  decimals?: number
  min?: number
  max?: number
  /** `source` is 'ai' when the figure is the one read from a photograph, untouched */
  onCommit: (value: number | undefined, source?: 'ai') => void
  /** Adds a camera button beside Done. Drawn inside this sheet, so it opens over it. */
  camera?: (actions: CameraActions) => ReactNode
  /** Adds a ± key where the decimal key would be; needs decimals={0} */
  signed?: boolean
  /** Adds a primary button that commits and moves on without closing */
  onNext?: (value: number | undefined) => void
  nextLabel?: string
  /** Also called straight after onCommit */
  onClose: () => void
  testID?: string
}

const ROWS: KeypadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['.', '0', 'del'],
]

// Height the sheet needs apart from the keys: title, value, footer and padding
const CHROME = 320

export function NumberPad(props: NumberPadProps) {
  const { visible, title, unit, value, decimals = 2, min, max, onCommit, onClose } = props
  const { signed, onNext, nextLabel = 'Next', camera } = props
  const testID = props.testID ?? 'numberpad'
  const separator = decimalSeparator()
  const { space, size, unitType, fontScale } = useTheme()
  const motion = useMotion()
  const { width, height } = useWindowDimensions()
  const insets = useSafeAreaInsets()
  const [shown, setShown] = useState<string>()
  const [text, setText] = useState('')
  // A prefilled value is replaced by the first digit typed, edited by delete
  const [fresh, setFresh] = useState(true)
  // `n` counts refusals, so the same message twice still shakes
  const [error, setError] = useState<{ message: string; n: number }>()
  const shake = useSharedValue(0)
  const [looking, setLooking] = useState(false)
  // The figure read from a photograph, while nothing has been typed over it
  const [read, setRead] = useState<string>()

  // Starts again when opened, or when moved on to another measurement while open
  const key = visible ? JSON.stringify([title, unit, value ?? null]) : undefined
  if (key !== shown) {
    setShown(key)
    if (visible) {
      setText(toKeypadText(value, decimals))
      setFresh(true)
      setError(undefined)
      setRead(undefined)
    } else setLooking(false)
  }

  useEffect(() => {
    if (!error) return
    haptics.warn()
    if (motion.reduced) return
    const to = motion.timing(motion.duration.shake)
    const { shakeShift: by } = motion
    shake.set(withSequence(to(by), to(-by), to(by), to(-by), to(0)))
  }, [error, motion, shake])
  const shaking = useAnimatedStyle(() => ({ transform: [{ translateX: shake.get() }] }))

  const press = (k: KeypadKey) => {
    haptics.tap()
    setText(pressKey(fresh && k !== 'del' && k !== '±' ? '' : text, k, decimals))
    setFresh(false)
    setError(undefined)
  }
  const clear = () => {
    haptics.select()
    setText('')
    setFresh(false)
    setError(undefined)
  }

  const refuse = (message: string) => setError((was) => ({ message, n: (was?.n ?? 0) + 1 }))
  const commit = (next: number | undefined, source: 'ai' | undefined) => {
    if (source) onCommit(next, source)
    else onCommit(next)
  }
  const finish = (then: (next: number | undefined) => void) => {
    const next = parseKeypad(text)
    const problem = rangeError(next, min, max)
    if (problem) return refuse(problem)
    haptics.commit()
    commit(next, fresh && text === read ? 'ai' : undefined)
    then(next)
  }
  // A figure from a photograph is filled in, and passes the same checks as a typed one
  const fill = (value: number) => {
    const filled = toKeypadText(value, decimals)
    setText(filled)
    setRead(filled)
    setFresh(true)
    setError(undefined)
    return parseKeypad(filled)
  }
  const cameraActions: CameraActions = {
    onUse: (value) => {
      const next = fill(value)
      setLooking(false)
      const problem = rangeError(next, min, max)
      if (problem) return refuse(problem)
      haptics.commit()
      commit(next, 'ai')
      onClose()
    },
    onType: (value) => {
      if (value !== undefined) fill(value)
      setLooking(false)
    },
    onClose: () => setLooking(false),
  }
  const done = () => finish(() => onClose())

  // Too short for keys under the value (a phone on its side): they sit beside it
  const beside = height < size.keypad.short && width > height
  const keyHeight = beside
    ? size.keypad.keyMin
    : Math.round(
        Math.min(
          size.keypad.key,
          Math.max(size.keypad.keyMin, (height * 0.9 - insets.top - insets.bottom - CHROME) / ROWS.length)
        )
      )

  const primary = onNext ? (
    <Button label={nextLabel} onPress={() => finish(onNext)} testID={`${testID}-next`} />
  ) : (
    <Button label="Done" onPress={done} testID={`${testID}-done`} />
  )
  const buttons = (
    <>
      {camera ? (
        <View style={[styles.row, styles.middle, { gap: space.md }]}>
          <IconButton
            icon={Camera}
            label="Photograph the display"
            onPress={() => setLooking(true)}
            testID={`${testID}-camera`}
          />
          <View style={styles.cell}>{primary}</View>
        </View>
      ) : (
        primary
      )}
      {onNext ? (
        <Button label="Done" variant="quiet" size={48} onPress={done} testID={`${testID}-done`} />
      ) : null}
    </>
  )

  const display = (
    <View style={{ gap: space.xs }}>
      <Animated.View
        collapsable={false}
        accessible
        accessibilityLiveRegion="polite"
        accessibilityLabel={text ? `${text.replace('.', separator)} ${unit}` : `Not entered, ${unit}`}
        style={[styles.value, { gap: space.xs, minHeight: size.keypad.key }, shaking]}
      >
        <Numeral
          valueTestID={`${testID}-value`}
          size="hero"
          value={text ? text.replace('.', separator) : '0'}
          color={text ? 'ink' : 'faint'}
        />
        <Text color="inkMuted" maxFontSizeMultiplier={fontScale.numeralHero} style={unitType.hero}>
          {unit}
        </Text>
      </Animated.View>
      {error ? (
        <Text variant="label" color="red" accessibilityRole="alert" style={styles.centred}>
          {error.message}
        </Text>
      ) : null}
    </View>
  )

  const keys = (
    <View>
      {ROWS.map((row) => (
        <View key={row[0]} style={styles.row}>
          {row
            .map((k) => (k === '.' && signed && decimals === 0 ? '±' : k))
            .map((k) =>
              k === '.' && decimals === 0 ? (
                <View key={k} style={styles.cell} />
              ) : (
                <Key
                  key={k}
                  testID={`${testID}-key-${k}`}
                  name={k}
                  face={k === '.' ? separator : k}
                  height={keyHeight}
                  onPress={() => press(k)}
                  onClear={k === 'del' ? clear : undefined}
                />
              )
            )}
        </View>
      ))}
    </View>
  )

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      titleVariant="label"
      testID={testID}
      footer={beside ? undefined : buttons}
    >
      {beside ? (
        <View style={[styles.row, { gap: space.xl }]}>
          <View style={[styles.cell, styles.column, { gap: space.sm }]}>
            {display}
            {buttons}
          </View>
          <View style={styles.cell}>{keys}</View>
        </View>
      ) : (
        <>
          {display}
          {keys}
        </>
      )}
      {looking && visible && camera ? camera(cameraActions) : null}
    </Sheet>
  )
}

const NAMES: Partial<Record<KeypadKey, string>> = { del: 'Delete', '.': 'Decimal point', '±': 'Plus or minus' }

type KeyProps = {
  name: KeypadKey
  face: string
  height: number
  onPress: () => void
  onClear?: () => void
  testID: string
}

/** No fill until touched: a flash under the finger. */
function Key({ name, face, height, onPress, onClear, testID }: KeyProps) {
  const { colors, radius, size } = useTheme()
  const motion = useMotion()
  const flash = useSharedValue(0)
  const lit = useAnimatedStyle(() => ({ opacity: flash.get() }))
  return (
    <PressableScale
      testID={testID}
      kind="none"
      accessibilityRole="button"
      accessibilityLabel={NAMES[name] ?? name}
      accessibilityActions={onClear && [{ name: 'clear', label: 'Clear' }]}
      onAccessibilityAction={onClear && ((e) => e.nativeEvent.actionName === 'clear' && onClear())}
      onPress={onPress}
      onLongPress={onClear}
      onPressIn={() => flash.set(motion.fade(1, motion.duration.flashIn))}
      onPressOut={() => flash.set(motion.fade(0, motion.duration.flashOut))}
      style={[styles.cell, styles.key, { minHeight: height }]}
    >
      <Animated.View
        collapsable={false}
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { backgroundColor: colors.sunken, borderRadius: radius.sm }, lit]}
      />
      {name === 'del' ? <Delete size={size.icon.xl - 2} color={colors.ink} /> : <Text variant="numeral">{face}</Text>}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  value: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', flexWrap: 'wrap' },
  centred: { textAlign: 'center' },
  row: { flexDirection: 'row' },
  middle: { alignItems: 'center' },
  cell: { flex: 1 },
  column: { justifyContent: 'center' },
  key: { alignItems: 'center', justifyContent: 'center' },
})
