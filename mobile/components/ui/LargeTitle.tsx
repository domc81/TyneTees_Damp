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
    <View onLayout={onLayout} style={{ gap: space.xs }}>
      {eyebrow ? (
        <Text variant="label" color="accentInk">
          {eyebrow}
        </Text>
      ) : null}
      <Text variant="display" accessibilityRole="header">
        {title}
      </Text>
      {subtitle ? <Text color="inkMuted">{subtitle}</Text> : null}
    </View>
  )
}
