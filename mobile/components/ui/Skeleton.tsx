import { useEffect, useState } from 'react'
import { Animated, StyleSheet, View, type DimensionValue } from 'react-native'
import { useReducedMotion } from 'react-native-reanimated'
import { useTheme } from '@/theme'
import { Card } from './Card'

export type SkeletonProps = { width?: DimensionValue; height?: number; radius?: number }

export function Skeleton({ width = '100%', height, radius }: SkeletonProps) {
  const theme = useTheme()
  const reduced = useReducedMotion()
  const [opacity] = useState(() => new Animated.Value(1))
  const { duration } = theme.motion

  // The native driver, not Reanimated: its loop updates views before they are mounted
  // and floods the Android log with exceptions on every screen change.
  useEffect(() => {
    if (reduced) return
    const to = (toValue: number) =>
      Animated.timing(opacity, { toValue, duration: duration.pulse, useNativeDriver: true })
    const loop = Animated.loop(Animated.sequence([to(0.45), to(1)]))
    loop.start()
    return () => loop.stop()
  }, [reduced, duration, opacity])

  return (
    <Animated.View
      style={[
        {
          width,
          height: height ?? theme.space.lg,
          borderRadius: radius ?? theme.radius.sm,
          backgroundColor: theme.colors.sunken,
        },
        { opacity },
      ]}
    />
  )
}

/** The silhouette of a job card: time, address lines, issue chips. */
export function SkeletonCard({ testID }: { testID?: string }) {
  const { space, radius, gap } = useTheme()
  return (
    <Card testID={testID} accessibilityLabel="Loading">
      <View style={{ gap: space.md }}>
        <Skeleton width="28%" height={space.xl} />
        <Skeleton width="72%" />
        <Skeleton width="52%" />
        <View style={[styles.row, { gap: gap.row }]}>
          <Skeleton width="24%" height={space.xl} radius={radius.pill} />
          <Skeleton width="30%" height={space.xl} radius={radius.pill} />
        </View>
      </View>
    </Card>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } })
