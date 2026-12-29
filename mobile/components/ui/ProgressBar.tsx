import { View } from 'react-native'
import { useTheme } from '@/theme'

export type ProgressBarProps = { value: number; accessibilityLabel?: string; testID?: string }

export function ProgressBar({ value, accessibilityLabel = 'Progress', testID }: ProgressBarProps) {
  const { colors, radius, size } = useTheme()
  const percent = Math.round(Math.min(1, Math.max(0, value || 0)) * 100)
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: percent }}
      style={{ height: size.progress, borderRadius: radius.pill, backgroundColor: colors.sunken, overflow: 'hidden' }}
    >
      <View
        style={{ width: `${percent}%`, height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent }}
      />
    </View>
  )
}
