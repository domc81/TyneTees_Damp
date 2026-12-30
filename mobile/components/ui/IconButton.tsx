import type { LucideIcon } from 'lucide-react-native'
import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme } from '@/theme'
import { PressableScale } from './PressableScale'

export type IconButtonProps = {
  icon: LucideIcon
  /** Spoken only */
  label: string
  onPress: () => void
  /** `hero` sits on the navy surfaces, `scrim` over photos and the camera */
  variant?: 'outline' | 'hero' | 'scrim'
  disabled?: boolean
  style?: StyleProp<ViewStyle>
  accessibilityHint?: string
  testID?: string
}

export function IconButton(props: IconButtonProps) {
  const { icon: Icon, label, onPress, variant = 'outline', disabled = false, style, testID } = props
  const { colors, radius, size } = useTheme()
  const skin = {
    outline: { bg: 'transparent', pressed: colors.sunken, fg: colors.ink, radius: radius.lg },
    hero: { bg: colors.heroTile, pressed: colors.heroTrack, fg: colors.hero.ink, radius: radius.lg },
    scrim: { bg: colors.scrim, pressed: colors.backdrop, fg: colors.scrimInk, radius: radius.pill },
  }[variant]
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={props.accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      haptic="tap"
      onPress={onPress}
      style={(pressed) => [
        styles.base,
        {
          width: size.target,
          height: size.target,
          borderRadius: skin.radius,
          backgroundColor: pressed ? skin.pressed : skin.bg,
          opacity: disabled ? 0.45 : 1,
        },
        variant === 'outline' ? { borderWidth: size.border, borderColor: colors.borderStrong } : null,
        style,
      ]}
    >
      <Icon size={size.icon.lg} color={skin.fg} />
    </PressableScale>
  )
}

const styles = StyleSheet.create({ base: { alignItems: 'center', justifyContent: 'center' } })
