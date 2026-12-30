import { Text as RNText, type TextProps as RNTextProps } from 'react-native'
import { useTheme, type Colors, type Tone, type TypeVariant } from '@/theme'

export type TextColor =
  | 'ink'
  | 'inkMuted'
  | 'inkSubtle'
  | 'faint'
  | 'accentInk'
  | 'onAccent'
  | 'heroInk'
  | 'heroInkMuted'
  | Tone

export function textColor(colors: Colors, color: TextColor): string {
  if (color === 'heroInk') return colors.hero.ink
  if (color === 'heroInkMuted') return colors.hero.inkMuted
  if (color === 'ink' || color === 'inkMuted' || color === 'inkSubtle' || color === 'faint') return colors[color]
  if (color === 'accentInk' || color === 'onAccent') return colors[color]
  return colors.tone[color].ink
}

export type TextProps = RNTextProps & { variant?: TypeVariant; color?: TextColor }

export function Text({ variant = 'body', color = 'ink', style, ...rest }: TextProps) {
  const { colors, type, fontScale } = useTheme()
  return (
    <RNText
      maxFontSizeMultiplier={fontScale[variant]}
      {...rest}
      style={[type[variant], { color: textColor(colors, color) }, style]}
    />
  )
}
