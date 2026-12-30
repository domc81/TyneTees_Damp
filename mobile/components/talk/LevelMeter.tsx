import { useEffect, useRef, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useMotion, useTheme } from '@/theme'

const SAMPLE_MS = 250

/** The last few seconds of the voice: new samples come in at the right and travel left. */
export function LevelMeter({ level }: { level: number }) {
  const { size, space } = useTheme()
  const latest = useRef(level)
  const [history, setHistory] = useState<number[]>(() => Array<number>(size.meter.bars).fill(0))
  useEffect(() => {
    latest.current = level
  }, [level])
  useEffect(() => {
    const timer = setInterval(() => setHistory((all) => [...all.slice(1), latest.current]), SAMPLE_MS)
    return () => clearInterval(timer)
  }, [])
  return (
    <View
      testID="level-meter"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.row, { gap: space.xs, height: size.meter.height }]}
    >
      {history.map((value, i) => (
        <Bar key={i} value={value} />
      ))}
    </View>
  )
}

function Bar({ value }: { value: number }) {
  const { colors, radius, size } = useTheme()
  const motion = useMotion()
  const { floor, height, bar } = size.meter
  const to = floor + Math.min(1, Math.max(0, value)) * (height - floor)
  const shared = useSharedValue(floor)
  useEffect(() => {
    shared.set(motion.timing(SAMPLE_MS)(to))
  }, [to, motion, shared])
  const style = useAnimatedStyle(() => ({ height: shared.get() }))
  return <Animated.View style={[{ width: bar, borderRadius: radius.pill, backgroundColor: colors.accent }, style]} />
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' } })
