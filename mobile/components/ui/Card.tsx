import type { ReactNode } from 'react'
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native'
import { useTheme, type Tone } from '@/theme'
import { haptics } from './haptics'

export type CardProps = {
  children: ReactNode
  onPress?: () => void
  tone?: Tone
  padding?: 'none' | 'md' | 'lg'
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
  accessibilityHint?: string
  testID?: string
}

export function Card({ children, onPress, tone, padding = 'lg', style, ...rest }: CardProps) {
  const { colors, radius, space, elevation } = useTheme()
  const base: ViewStyle = {
    backgroundColor: tone ? colors.tone[tone].soft : colors.surface,
    borderRadius: radius.card,
    padding: { none: 0, md: space.md, lg: space.xl - space.xs }[padding],
    gap: space.sm,
    overflow: padding === 'none' ? 'hidden' : 'visible',
    ...elevation.raised,
  }
  if (!onPress) {
    return (
      <View {...rest} style={[base, style]}>
        {children}
      </View>
    )
  }
  return (
    <Pressable
      {...rest}
      accessibilityRole="button"
      onPress={() => {
        haptics.tap()
        onPress()
      }}
      style={({ pressed }) => [base, pressed && { backgroundColor: colors.sunken }, style]}
    >
      {children}
    </Pressable>
  )
}
