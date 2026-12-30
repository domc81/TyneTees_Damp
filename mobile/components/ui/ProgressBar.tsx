import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useMotion, useTheme } from '@/theme'

export type ProgressBarProps = { value: number; accessibilityLabel?: string; testID?: string }

export function ProgressBar({ value, accessibilityLabel = 'Progress', testID }: ProgressBarProps) {
  const { colors, radius, size } = useTheme()
  const motion = useMotion()
  const fraction = Math.min(1, Math.max(0, value || 0))
  const [width, setWidth] = useState(0)
  const shown = useSharedValue(fraction)
  useEffect(() => {
    shown.set(motion.timing(motion.duration.slow)(fraction))
  }, [motion, fraction, shown])
  // A full-width fill slid into view, so nothing is re-laid out while it moves
  const slide = useAnimatedStyle(() => ({
    opacity: width ? 1 : 0,
    transform: [{ translateX: -width * (1 - shown.get()) }],
  }))
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: 100, now: Math.round(fraction * 100) }}
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: size.progress, borderRadius: radius.pill, backgroundColor: colors.sunken, overflow: 'hidden' }}
    >
      <Animated.View
        collapsable={false}
        style={[{ width: '100%', height: '100%', borderRadius: radius.pill, backgroundColor: colors.accent }, slide]}
      />
    </View>
  )
}
