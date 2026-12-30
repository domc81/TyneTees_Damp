import { Minus, Plus, type LucideIcon } from 'lucide-react-native'
import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme'
import { haptics } from './haptics'
import { PressableScale } from './PressableScale'

export type StepCapsuleProps = {
  onPrev: () => void
  onNext: () => void
  prevLabel: string
  nextLabel: string
  prevDisabled?: boolean
  nextDisabled?: boolean
  prevIcon?: LucideIcon
  nextIcon?: LucideIcon
  prevTestID?: string
  nextTestID?: string
  /** The centre. It takes the spare width, so give the capsule `alignSelf: 'stretch'` to fill a row. */
  children: ReactNode
  style?: StyleProp<ViewStyle>
  testID?: string
}

/** One sunken control: a step back, what is chosen, a step on. */
export function StepCapsule(props: StepCapsuleProps) {
  const { colors, radius, size } = useTheme()
  const side = (Icon: LucideIcon, label: string, onPress: () => void, disabled: boolean, testID?: string) => (
    <PressableScale
      testID={testID}
      kind="none"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        haptics.select()
        onPress()
      }}
      style={(pressed) => [
        styles.side,
        { width: size.capsule.side, backgroundColor: pressed ? colors.accentSoft : 'transparent' },
        { opacity: disabled ? 0.35 : 1 },
      ]}
    >
      <Icon size={size.capsule.icon} color={colors.ink} />
    </PressableScale>
  )
  const rule = <View style={{ width: size.hairline, backgroundColor: colors.separator }} />
  return (
    <View
      testID={props.testID}
      collapsable={false}
      style={[
        styles.capsule,
        { minHeight: size.target, borderRadius: radius.lg, backgroundColor: colors.sunken },
        props.style,
      ]}
    >
      {side(props.prevIcon ?? Minus, props.prevLabel, props.onPrev, !!props.prevDisabled, props.prevTestID)}
      {rule}
      <View style={[styles.centre, { minWidth: size.capsule.side }]}>{props.children}</View>
      {rule}
      {side(props.nextIcon ?? Plus, props.nextLabel, props.onNext, !!props.nextDisabled, props.nextTestID)}
    </View>
  )
}

const styles = StyleSheet.create({
  capsule: { flexDirection: 'row', alignItems: 'stretch', overflow: 'hidden' },
  side: { alignItems: 'center', justifyContent: 'center' },
  centre: { flexGrow: 1, flexShrink: 1, alignItems: 'center', justifyContent: 'center' },
})
