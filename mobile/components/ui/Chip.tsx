import type { LucideIcon } from 'lucide-react-native'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTheme, type Tone } from '@/theme'
import { haptics } from './haptics'
import { Text } from './Text'

export type ChipProps = {
  label: string
  selected: boolean
  onPress: () => void
  icon?: LucideIcon
  tone?: Tone
  disabled?: boolean
  role?: 'button' | 'radio' | 'checkbox'
  testID?: string
}

export function Chip({ label, selected, onPress, icon: Icon, tone, disabled, role = 'button', testID }: ChipProps) {
  const { colors, radius, space, size } = useTheme()
  const swatch = tone && colors.tone[tone]
  const fg = selected ? (swatch?.ink ?? colors.accentInk) : colors.ink
  return (
    <Pressable
      testID={testID}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'button' ? { selected, disabled } : { checked: selected, disabled }}
      disabled={disabled}
      onPress={() => {
        haptics.select()
        onPress()
      }}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: size.targetSm,
          borderRadius: radius.pill,
          paddingHorizontal: space.lg,
          gap: space.sm,
          borderWidth: size.stroke,
          borderColor: selected ? (swatch?.solid ?? colors.accent) : 'transparent',
          backgroundColor: selected ? (swatch?.soft ?? colors.accentSoft) : pressed ? colors.accentSoft : colors.sunken,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      {Icon ? <Icon size={size.icon.md} color={swatch ? swatch.solid : fg} /> : null}
      <Text variant="label" numberOfLines={1} style={[styles.label, { color: fg }]}>
        {label}
      </Text>
    </Pressable>
  )
}

export type ChipOption<T extends string> = { value: T; label: string; icon?: LucideIcon; tone?: Tone }

export type ChipGroupProps<T extends string> = {
  options: readonly ChipOption<T>[]
  accessibilityLabel?: string
  testID?: string
} & (
  | { multiple: true; value: readonly T[]; onChange: (value: T[]) => void }
  | { multiple?: false; value: T | undefined; onChange: (value: T | undefined) => void }
)

export function ChipGroup<T extends string>(props: ChipGroupProps<T>) {
  const { gap } = useTheme()
  const isOn = (v: T) => (props.multiple ? props.value.includes(v) : props.value === v)
  const toggle = (v: T) => {
    if (!props.multiple) return props.onChange(isOn(v) ? undefined : v)
    props.onChange(isOn(v) ? props.value.filter((x) => x !== v) : [...props.value, v])
  }
  return (
    <View
      testID={props.testID}
      accessibilityLabel={props.accessibilityLabel}
      accessibilityRole={props.multiple ? undefined : 'radiogroup'}
      style={[styles.group, { gap: gap.row }]}
    >
      {props.options.map((o) => (
        <Chip
          key={o.value}
          label={o.label}
          icon={o.icon}
          tone={o.tone}
          selected={isOn(o.value)}
          role={props.multiple ? 'checkbox' : 'radio'}
          onPress={() => toggle(o.value)}
          testID={props.testID && `${props.testID}-${o.value}`}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', maxWidth: '100%' },
  group: { flexDirection: 'row', flexWrap: 'wrap' },
  label: { flexShrink: 1 },
})
