import { Text as RNText, type TextProps as RNTextProps } from 'react-native'
import { useTheme, type Tone, type TypeVariant } from '@/theme'

export type TextColor = 'ink' | 'inkMuted' | 'accentInk' | 'onAccent' | Tone

export type TextProps = RNTextProps & { variant?: TypeVariant; color?: TextColor }

export function Text({ variant = 'body', color = 'ink', style, ...rest }: TextProps) {
  const { colors, type, fontScale } = useTheme()
  const resolved =
    color === 'ink' || color === 'inkMuted' || color === 'accentInk' || color === 'onAccent'
      ? colors[color]
      : colors.tone[color].ink
  return (
    <RNText
      maxFontSizeMultiplier={fontScale[variant]}
      {...rest}
      style={[type[variant], { color: resolved }, style]}
    />
  )
}
