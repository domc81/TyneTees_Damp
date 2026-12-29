import { Minus, Plus, type LucideIcon } from 'lucide-react-native'
import { Pressable, View } from 'react-native'
import { haptics, Text } from '@/components/ui'
import { useTheme } from '@/theme'

export type StepperProps = {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  testID?: string
}

export function Stepper({ label, value, onChange, min = 0, max = 99, testID = 'stepper' }: StepperProps) {
  const { colors, radius, space, size } = useTheme()
  const button = (Icon: LucideIcon, next: number, disabled: boolean, name: string, id: string) => (
    <Pressable
      testID={`${testID}-${id}`}
      accessibilityRole="button"
      accessibilityLabel={`${name} ${label}`}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => {
        haptics.select()
        onChange(next)
      }}
      style={({ pressed }) => ({
        width: size.target,
        height: size.target,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: radius.pill,
        backgroundColor: pressed ? colors.accentSoft : colors.sunken,
        opacity: disabled ? 0.4 : 1,
      })}
    >
      <Icon size={size.icon.lg} color={colors.ink} />
    </Pressable>
  )
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Text style={{ flex: 1 }}>{label}</Text>
      {button(Minus, value - 1, value <= min, 'Fewer', 'minus')}
      <Text
        variant="numeral"
        testID={`${testID}-value`}
        accessibilityLiveRegion="polite"
        style={{ minWidth: size.targetSm, textAlign: 'center' }}
      >
        {value}
      </Text>
      {button(Plus, value + 1, value >= max, 'More', 'plus')}
    </View>
  )
}
