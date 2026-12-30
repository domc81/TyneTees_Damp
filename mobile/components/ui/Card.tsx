import type { ReactNode } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import { alpha, useTheme, type Tone } from '@/theme'
import { GradientFill } from './GradientFill'
import { PressableScale } from './PressableScale'

export type CardProps = {
  children: ReactNode
  onPress?: () => void
  /** Defaults to `tone` when a tone is given, otherwise `plain` */
  variant?: 'plain' | 'hero' | 'inset' | 'tone'
  tone?: Tone
  padding?: 'none' | 'md' | 'lg'
  /** Hero only: drawn over the gradient, behind the content. Position it absolutely. */
  watermark?: ReactNode
  style?: StyleProp<ViewStyle>
  accessibilityLabel?: string
  accessibilityHint?: string
  testID?: string
}

/** The navy gradient, top left to bottom right. The parent clips it. */
export function HeroFill() {
  const { colors } = useTheme()
  return (
    <GradientFill
      to="corner"
      stops={[
        { offset: 0, color: colors.hero.from },
        { offset: 1, color: colors.hero.to },
      ]}
    />
  )
}

export function Card({ children, onPress, tone, padding = 'lg', watermark, style, ...props }: CardProps) {
  const { variant = tone ? 'tone' : 'plain', ...rest } = props
  const { colors, radius, space, size, elevation, level } = useTheme()
  const skin: ViewStyle = {
    plain: { ...level.raised, borderRadius: radius.card },
    hero: {
      backgroundColor: colors.hero.from,
      borderRadius: radius.hero,
      overflow: 'hidden' as const,
      ...elevation.floating,
    },
    inset: { backgroundColor: colors.sunken, borderRadius: radius.lg },
    tone: {
      backgroundColor: colors.tone[tone ?? 'amber'].soft,
      borderRadius: radius.card,
      borderWidth: size.hairline,
      borderColor: alpha(colors.tone[tone ?? 'amber'].solid, 0.3),
    },
  }[variant]
  const base: StyleProp<ViewStyle> = [
    { padding: { none: 0, md: space.md, lg: space.xl }[padding], gap: space.sm },
    padding === 'none' && styles.clip,
    skin,
  ]
  const content = (
    <>
      {variant === 'hero' ? <HeroFill /> : null}
      {watermark}
      {children}
    </>
  )
  if (!onPress) {
    return (
      <View {...rest} collapsable={false} style={[base, style]}>
        {content}
      </View>
    )
  }
  return (
    <PressableScale
      {...rest}
      accessibilityRole="button"
      kind="card"
      haptic="tap"
      onPress={onPress}
      style={[base, style]}
    >
      {(pressed) => (
        <>
          {content}
          {pressed ? (
            <View
              pointerEvents="none"
              style={[StyleSheet.absoluteFill, { backgroundColor: colors.pressWash, borderRadius: skin.borderRadius }]}
            />
          ) : null}
        </>
      )}
    </PressableScale>
  )
}

const styles = StyleSheet.create({ clip: { overflow: 'hidden' } })
