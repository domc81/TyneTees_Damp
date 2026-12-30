import { useEffect, useId, useRef, useState } from 'react'
import { Animated, Easing, StyleSheet, View, type DimensionValue } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'
import { useMotion, useTheme } from '@/theme'
import { Card } from './Card'

export type SkeletonProps = { width?: DimensionValue; height?: number; radius?: number }

export function Skeleton({ width = '100%', height, radius }: SkeletonProps) {
  const theme = useTheme()
  const { reduced } = useMotion()
  const id = `sheen${useId().replace(/:/g, '')}`
  const [travel] = useState(() => new Animated.Value(0))
  const [wide, setWide] = useState(0)
  const { sweep } = theme.motion.duration

  // The native driver, not Reanimated: its loop updates views before they are mounted
  // and floods the Android log with exceptions on every screen change.
  useEffect(() => {
    if (reduced || !wide) return
    const loop = Animated.loop(
      Animated.timing(travel, { toValue: 1, duration: sweep, easing: Easing.linear, useNativeDriver: true })
    )
    loop.start()
    return () => loop.stop()
  }, [reduced, wide, sweep, travel])

  const translateX = travel.interpolate({ inputRange: [0, 1], outputRange: [-wide, wide] })
  return (
    <View
      onLayout={(e) => setWide(e.nativeEvent.layout.width)}
      style={{
        width,
        height: height ?? theme.space.lg,
        borderRadius: radius ?? theme.radius.sm,
        backgroundColor: theme.colors.sunken,
        overflow: 'hidden',
      }}
    >
      {reduced || !wide ? null : (
        <Animated.View collapsable={false} style={[StyleSheet.absoluteFill, { transform: [{ translateX }] }]}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id={id} x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={theme.colors.sheen} stopOpacity={0} />
                <Stop offset="0.5" stopColor={theme.colors.sheen} />
                <Stop offset="1" stopColor={theme.colors.sheen} stopOpacity={0} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill={`url(#${id})`} />
          </Svg>
        </Animated.View>
      )}
    </View>
  )
}

/** The silhouette of a job card: time, address lines, issue chips. */
export function SkeletonCard({ testID }: { testID?: string }) {
  const { space, radius, gap } = useTheme()
  return (
    <Card testID={testID} accessibilityLabel="Loading">
      <View style={{ gap: space.md }}>
        <Skeleton width="28%" height={space.xxl} />
        <Skeleton width="72%" />
        <Skeleton width="52%" />
        <View style={[styles.row, { gap: gap.row }]}>
          <Skeleton width="24%" height={space.xxl} radius={radius.pill} />
          <Skeleton width="30%" height={space.xxl} radius={radius.pill} />
        </View>
      </View>
    </Card>
  )
}

/** The next-job card. */
export function HeroSkeleton({ testID }: { testID?: string }) {
  const { space, radius } = useTheme()
  return (
    <View testID={testID} accessible accessibilityLabel="Loading">
      <Skeleton height={space.giant * 4} radius={radius.hero} />
    </View>
  )
}

/** The survey home card: ring and what comes next. */
export function RingSkeleton({ testID }: { testID?: string }) {
  const { space, size, radius } = useTheme()
  return (
    <Card testID={testID} accessibilityLabel="Loading">
      <View style={[styles.row, styles.middle, { gap: space.xl }]}>
        <Skeleton width={size.ring.large} height={size.ring.large} radius={radius.pill} />
        <View style={[styles.fill, { gap: space.md }]}>
          <Skeleton width="80%" height={space.xl} />
          <Skeleton width="60%" />
          <Skeleton width="40%" />
        </View>
      </View>
    </Card>
  )
}

export function RowsSkeleton({ count = 5, testID }: { count?: number; testID?: string }) {
  const { space, size, radius } = useTheme()
  return (
    <Card testID={testID} accessibilityLabel="Loading">
      {Array.from({ length: count }, (_, i) => (
        <View key={i} style={[styles.row, styles.middle, { gap: space.md, minHeight: size.row }]}>
          <Skeleton width={size.node.size} height={size.node.size} radius={radius.pill} />
          <View style={[styles.fill, { gap: space.sm }]}>
            <Skeleton width="55%" />
            <Skeleton width="35%" height={space.md} />
          </View>
        </View>
      ))}
    </Card>
  )
}

/** True while loading, and until the skeleton has been up long enough not to flicker. */
export function useMinimumLoading(loading: boolean, ms = 300): boolean {
  const [held, setHeld] = useState(loading)
  const since = useRef(0)
  if (loading && !held) setHeld(true)
  useEffect(() => {
    if (loading) {
      since.current ||= Date.now()
      return
    }
    const timer = setTimeout(
      () => {
        since.current = 0
        setHeld(false)
      },
      Math.max(0, ms - (Date.now() - since.current))
    )
    return () => clearTimeout(timer)
  }, [loading, ms])
  return loading || held
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' }, middle: { alignItems: 'center' }, fill: { flex: 1 } })
