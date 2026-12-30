import { View, type LayoutChangeEvent } from 'react-native'
import { useTheme } from '@/theme'
import { Text } from './Text'

export type LargeTitleProps = {
  title: string
  subtitle?: string
  eyebrow?: string
  onLayout?: (e: LayoutChangeEvent) => void
}

export function LargeTitle({ title, subtitle, eyebrow, onLayout }: LargeTitleProps) {
  const { space } = useTheme()
  return (
    <View onLayout={onLayout}>
      {eyebrow ? (
        <Text variant="overline" color="accentInk" style={{ marginBottom: space.xs, fontVariant: ['tabular-nums'] }}>
          {eyebrow}
        </Text>
      ) : null}
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? (
        <Text color="inkMuted" numberOfLines={2} style={{ marginTop: space.xs + space.xxs }}>
          {subtitle}
        </Text>
      ) : null}
    </View>
  )
}
