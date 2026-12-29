import { Delete } from 'lucide-react-native'
import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme'
import { Button } from './Button'
import { haptics } from './haptics'
import { decimalSeparator, parseKeypad, pressKey, rangeError, toKeypadText, type KeypadKey } from './keypad'
import { Sheet } from './Sheet'
import { Text } from './Text'

export type NumberPadProps = {
  visible: boolean
  title: string
  unit: string
  value?: number
  decimals?: number
  min?: number
  max?: number
  onCommit: (value: number | undefined) => void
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

export function NumberPad(props: NumberPadProps) {
  const { visible, title, unit, value, decimals = 2, min, max, onCommit, onClose } = props
  const { signed, onNext, nextLabel = 'Next' } = props
  const testID = props.testID ?? 'numberpad'
  const separator = decimalSeparator()
  const { colors, radius, space, size } = useTheme()
  const [shown, setShown] = useState<string>()
  const [text, setText] = useState('')
  // A prefilled value is replaced by the first digit typed, edited by delete
  const [fresh, setFresh] = useState(true)
  const [error, setError] = useState<string>()

  // Starts again when opened, or when moved on to another measurement while open
  const key = visible ? JSON.stringify([title, unit, value ?? null]) : undefined
  if (key !== shown) {
    setShown(key)
    if (visible) {
      setText(toKeypadText(value, decimals))
      setFresh(true)
      setError(undefined)
    }
  }

  const press = (key: KeypadKey) => {
    haptics.tap()
    setText(pressKey(fresh && key !== 'del' && key !== '±' ? '' : text, key, decimals))
    setFresh(false)
    setError(undefined)
  }

  const finish = (then: (next: number | undefined) => void) => {
    const next = parseKeypad(text)
    const problem = rangeError(next, min, max)
    if (problem) return setError(problem)
    haptics.commit()
    onCommit(next)
    then(next)
  }
  const done = () => finish(() => onClose())

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title={title}
      testID={testID}
      footer={
        onNext ? (
          <>
            <Button label={nextLabel} onPress={() => finish(onNext)} testID={`${testID}-next`} />
            <Button label="Done" variant="quiet" size={48} onPress={done} testID={`${testID}-done`} />
          </>
        ) : (
          <Button label="Done" onPress={done} testID={`${testID}-done`} />
        )
      }
    >
      <View style={[styles.display, { gap: space.sm, minHeight: size.key }]}>
        <View style={[styles.value, { gap: space.sm }]} accessibilityLiveRegion="polite">
          <Text variant="numeralDisplay" color={text ? 'ink' : 'inkMuted'} testID={`${testID}-value`}>
            {text ? text.replace('.', separator) : '–'}
          </Text>
          <Text variant="heading" color="inkMuted">
            {unit}
          </Text>
        </View>
        <Button
          label="Clear"
          variant="quiet"
          size={48}
          disabled={!text}
          onPress={() => {
            setText('')
            setError(undefined)
          }}
          testID={`${testID}-clear`}
        />
      </View>
      {error ? (
        <Text variant="label" color="red" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
      {ROWS.map((row) => (
        <View key={row[0]} style={[styles.row, { gap: space.sm }]}>
          {row.map((k) => (k === '.' && signed && decimals === 0 ? '±' : k)).map((key) =>
            key === '.' && decimals === 0 ? (
              <View key={key} style={styles.cell} />
            ) : (
              <Pressable
                key={key}
                testID={`${testID}-key-${key}`}
                accessibilityRole="button"
                accessibilityLabel={
                  key === 'del' ? 'Delete' : key === '.' ? 'Decimal point' : key === '±' ? 'Plus or minus' : key
                }
                onPress={() => press(key)}
                style={({ pressed }) => [
                  styles.cell,
                  styles.key,
                  {
                    minHeight: size.key,
                    borderRadius: radius.lg,
                    backgroundColor: pressed ? colors.accentSoft : colors.sunken,
                  },
                ]}
              >
                {key === 'del' ? (
                  <Delete size={size.icon.xl} color={colors.ink} />
                ) : (
                  <Text variant="numeral">{key === '.' ? separator : key}</Text>
                )}
              </Pressable>
            )
          )}
        </View>
      ))}
    </Sheet>
  )
}

const styles = StyleSheet.create({
  display: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  value: { flexDirection: 'row', alignItems: 'baseline', flexShrink: 1 },
  row: { flexDirection: 'row' },
  cell: { flex: 1 },
  key: { alignItems: 'center', justifyContent: 'center' },
})
