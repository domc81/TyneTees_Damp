import { Check, type LucideIcon } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useTheme, type Tone } from '@/theme'
import { PopIn } from './PopIn'
import { PressableScale } from './PressableScale'
import { Text } from './Text'

/** Fill, edge and ink of a selectable chip. */
export function useChipSkin(selected: boolean, tone?: Tone) {
  const { scheme, colors, size } = useTheme()
  const swatch = tone && colors.tone[tone]
  return {
    fg: selected ? (swatch?.ink ?? colors.accentInk) : colors.ink,
    iconColor: swatch ? swatch.solid : selected ? colors.accentInk : colors.ink,
    box: (pressed: boolean) => ({
      borderWidth: selected ? size.border : size.hairline,
      borderColor: selected ? (swatch?.solid ?? colors.accent) : colors.border,
      backgroundColor: selected
        ? (swatch?.soft ?? colors.accentSoft)
        : pressed
          ? colors.sunken
          : scheme === 'dark'
            ? colors.surface2
            : colors.surface,
    }),
  }
}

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
  const { radius, space, size } = useTheme()
  const skin = useChipSkin(selected, tone)
  const [touched, setTouched] = useState(false)
  const slop = (size.targetSm - size.chip) / 2
  return (
    <PressableScale
      testID={testID}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={role === 'button' ? { selected, disabled } : { checked: selected, disabled }}
      disabled={disabled}
      hitSlop={{ top: slop, bottom: slop }}
      haptic="select"
      onPress={() => {
        setTouched(true)
        onPress()
      }}
      style={(pressed) => [
        styles.chip,
        skin.box(pressed),
        {
          minHeight: size.chip,
          borderRadius: radius.pill,
          paddingHorizontal: space.lg,
          paddingVertical: space.xs,
          gap: space.sm - space.xxs,
          opacity: disabled ? 0.45 : 1,
        },
      ]}
    >
      {selected ? (
        <PopIn animate={touched}>
          <Check size={size.icon.sm} color={skin.fg} strokeWidth={size.stroke + 0.5} />
        </PopIn>
      ) : null}
      {Icon ? <Icon size={size.icon.chevron} color={skin.iconColor} /> : null}
      <Text variant="label" numberOfLines={1} style={[styles.label, { color: skin.fg }]}>
        {label}
      </Text>
    </PressableScale>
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
