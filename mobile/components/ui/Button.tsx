import type { LucideIcon } from 'lucide-react-native'
import { ActivityIndicator, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme'
import { haptics } from './haptics'
import { Text } from './Text'

export type ButtonProps = {
  label: string
  onPress: () => void
  variant?: 'primary' | 'secondary' | 'quiet' | 'danger'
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
  const { colors, radius, space, size, motion } = useTheme()
  const skin = {
    primary: { bg: colors.accent, pressed: colors.accentPressed, fg: colors.onAccent },
    secondary: { bg: colors.accentSoft, pressed: colors.sunken, fg: colors.accentInk },
    quiet: { bg: 'transparent', pressed: colors.sunken, fg: colors.accentInk },
    danger: { bg: colors.tone.red.soft, pressed: colors.sunken, fg: colors.tone.red.ink },
  }[variant]
  const fg = disabled ? colors.inkMuted : skin.fg

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => [
        styles.base,
        {
          minHeight: height,
          borderRadius: radius.lg,
          paddingHorizontal: space.xl,
          paddingVertical: space.sm,
          backgroundColor: disabled ? colors.sunken : pressed ? skin.pressed : skin.bg,
          transform: [{ scale: pressed ? motion.pressScale : 1 }],
        },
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
    </Pressable>
  )
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { textAlign: 'center', flexShrink: 1 },
})
