import type { LucideIcon } from 'lucide-react-native'
import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme'
import { PressableScale } from './PressableScale'
import { Text } from './Text'

export type ButtonProps = {
  label: string
  onPress: () => void
  /** `hero` is the white button that sits on the navy surfaces */
  variant?: 'primary' | 'secondary' | 'outline' | 'quiet' | 'danger' | 'hero'
  size?: 56 | 48
  icon?: LucideIcon
  loading?: boolean
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
  accessibilityHint?: string
  testID?: string
}

export function Button(props: ButtonProps) {
  const { label, onPress, variant = 'primary', size: height = 56, icon: Icon } = props
  const { loading = false, disabled = false, style, testID, accessibilityHint } = props
  const { colors, radius, space, size, elevation } = useTheme()
  const skin = {
    primary: { bg: colors.accentFill, pressed: colors.accentPressed, fg: colors.onAccent },
    secondary: { bg: colors.accentSoft, pressed: colors.sunken, fg: colors.accentInk },
    outline: { bg: 'transparent', pressed: colors.sunken, fg: colors.ink },
    quiet: { bg: 'transparent', pressed: colors.sunken, fg: colors.accentInk },
    danger: { bg: 'transparent', pressed: colors.tone.red.soft, fg: colors.tone.red.ink },
    hero: { bg: colors.heroButton.bg, pressed: colors.heroButton.pressed, fg: colors.heroButton.ink },
  }[variant]
  const border = { outline: colors.borderStrong, danger: colors.tone.red.soft }[variant as 'outline' | 'danger']
  const fg = disabled ? colors.inkMuted : skin.fg

  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      haptic="tap"
      onPress={onPress}
      style={(pressed) => [
        styles.base,
        {
          minHeight: height,
          borderRadius: radius.lg,
          paddingHorizontal: space.xl,
          paddingVertical: space.sm,
          backgroundColor: disabled ? colors.sunken : pressed ? skin.pressed : skin.bg,
        },
        border && !disabled ? { borderWidth: size.border, borderColor: border } : null,
        variant === 'primary' && !disabled && !pressed ? elevation.primary : null,
        style,
      ]}
    >
      {/* Content stays laid out while loading so the width never jumps. Not collapsable:
          the opacity change would otherwise re-parent the label, and Android kills the
          whole app if that happens while the screen is leaving. */}
      <View
        collapsable={false}
        style={[styles.row, { gap: space.sm, opacity: loading ? 0 : 1 }]}
      >
        {Icon ? <Icon size={size.icon.md} color={fg} strokeWidth={size.stroke + 0.25} /> : null}
        <Text variant="button" style={[styles.label, { color: fg }]}>
          {label}
        </Text>
      </View>
      {loading ? <ActivityIndicator color={fg} style={StyleSheet.absoluteFill} /> : null}
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { textAlign: 'center', flexShrink: 1 },
})
