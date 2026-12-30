import { useEffect, useState } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'
import { useMotion, useTheme, type NumeralSize, type TypeVariant } from '@/theme'
import { Text, type TextColor } from './Text'

const VARIANT: Record<NumeralSize, TypeVariant> = {
  hero: 'numeralHero',
  display: 'numeralDisplay',
  regular: 'numeral',
  small: 'numeralSmall',
}

export type NumeralProps = {
  value: string | number
  unit?: string
  size?: NumeralSize
  color?: TextColor
  unitColor?: TextColor
  /** Roll the digits when the value changes */
  roll?: boolean
  accessibilityLabel?: string
  style?: StyleProp<ViewStyle>
  testID?: string
  /** On the current digits alone, without the unit or the ones rolling away */
  valueTestID?: string
}

export function Numeral(props: NumeralProps) {
  const { value, unit, size = 'regular', color = 'ink', roll = true, style, testID } = props
  const { unitType, fontScale, space } = useTheme()
  const text = String(value)
  const [shown, setShown] = useState<{ text: string; from?: string }>({ text })
  if (shown.text !== text) setShown({ text, from: shown.text })

  const percent = unit === '%'
  const spoken = unit ? `${text}${percent ? '' : ' '}${unit}` : text
  const unitColor = props.unitColor ?? (color === 'heroInk' ? 'heroInkMuted' : 'inkSubtle')

  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={props.accessibilityLabel ?? spoken}
      style={[styles.row, { gap: percent ? space.xxs : space.xs }, style]}
    >
      <Digits
        key={shown.text}
        text={shown.text}
        from={roll ? shown.from : undefined}
        variant={VARIANT[size]}
        color={color}
        testID={props.valueTestID}
      />
      {unit ? (
        <Text color={unitColor} maxFontSizeMultiplier={fontScale[VARIANT[size]]} style={unitType[size]}>
          {unit}
        </Text>
      ) : null}
    </View>
  )
}

type DigitsProps = { text: string; from?: string; variant: TypeVariant; color: TextColor; testID?: string }

// Remounted for each new value, so the first frame already has the old digits in place
function Digits({ text, from, variant, color, testID }: DigitsProps) {
  const motion = useMotion()
  const { space } = useTheme()
  const [leaving, setLeaving] = useState(from)
  const progress = useSharedValue(from === undefined ? 1 : 0)
  const travel = motion.reduced ? 0 : motion.swapShift

  useEffect(() => {
    if (from === undefined) return
    progress.set(
      motion.fade(1, motion.duration.swap, (done) => {
        'worklet'
        if (done) scheduleOnRN(setLeaving, undefined)
      })
    )
  }, [from, motion, progress])

  const arriving = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: travel * (1 - progress.get()) }],
  }))
  const departing = useAnimatedStyle(() => ({
    opacity: 1 - progress.get(),
    transform: [{ translateY: -travel * progress.get() }],
  }))

  return (
    <View>
      <Animated.View collapsable={false} style={arriving}>
        <Text testID={testID} variant={variant} color={color} numberOfLines={1}>
          {text}
        </Text>
      </Animated.View>
      {leaving !== undefined ? (
        // Wider than the new value, so a longer old one is not cut short
        <Animated.View
          pointerEvents="none"
          accessibilityElementsHidden
          importantForAccessibility="no-hide-descendants"
          style={[styles.leaving, { left: -space.giant, right: -space.giant }, departing]}
        >
          <Text variant={variant} color={color} numberOfLines={1} style={styles.centred}>
            {leaving}
          </Text>
        </Animated.View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'baseline' },
  leaving: { position: 'absolute', top: 0 },
  centred: { textAlign: 'center' },
})
