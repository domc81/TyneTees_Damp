import { Check } from 'lucide-react-native'
import { useEffect, useState } from 'react'
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import Svg, { Circle } from 'react-native-svg'
import { useMotion, useTheme } from '@/theme'
import { PopIn } from './PopIn'
import { Text } from './Text'

export type NodeState = 'todo' | 'current' | 'started' | 'done'

export type TimelineNodeProps = {
  state: NodeState
  /** Stage number, shown until done */
  number: number
  /** For `started`: share of things done, 0 to 1 */
  progress?: number
  testID?: string
}

const SPOKEN: Record<NodeState, string> = { todo: 'to do', current: 'next', started: 'started', done: 'done' }

export function TimelineNode({ state, number, progress = 0, testID }: TimelineNodeProps) {
  const { colors, size } = useTheme()
  const [first] = useState(state)
  const box = size.node.size
  const r = (box - size.stroke) / 2
  const around = 2 * Math.PI * r
  // Stops at three quarters, so a part-done stage never looks closed
  const sweep = around * Math.min(0.75, Math.max(0.08, progress))
  const spread = (size.node.halo - box) / 2
  const circle = { width: box, height: box, borderRadius: box / 2 }
  return (
    <View
      testID={testID}
      accessible
      accessibilityLabel={`Stage ${number}, ${SPOKEN[state]}`}
      style={[circle, styles.middle]}
    >
      {state === 'current' ? (
        <View
          style={[
            styles.halo,
            {
              top: -spread,
              left: -spread,
              width: size.node.halo,
              height: size.node.halo,
              borderRadius: size.node.halo / 2,
              backgroundColor: colors.accentSoft,
            },
          ]}
        />
      ) : null}
      {state === 'done' ? (
        <View collapsable={false} style={[circle, styles.middle, { backgroundColor: colors.tone.green.solid }]}>
          <PopIn animate={first !== 'done'}>
            <Check size={size.icon.md} color={colors.scrimInk} strokeWidth={3} />
          </PopIn>
        </View>
      ) : (
        <Svg width={box} height={box} style={StyleSheet.absoluteFill}>
          <Circle
            cx={box / 2}
            cy={box / 2}
            r={r}
            strokeWidth={size.stroke}
            stroke={state === 'todo' ? colors.faint : state === 'started' ? colors.track : colors.accent}
            fill="none"
          />
          {state === 'started' ? (
            <Circle
              cx={box / 2}
              cy={box / 2}
              r={r}
              transform={`rotate(-90 ${box / 2} ${box / 2})`}
              strokeWidth={size.stroke}
              stroke={colors.accent}
              strokeDasharray={[sweep, around]}
              strokeLinecap="round"
              fill="none"
            />
          ) : null}
          {state === 'current' ? <Circle cx={box / 2} cy={box / 2} r={box * 0.19} fill={colors.accent} /> : null}
        </Svg>
      )}
      {state === 'todo' || state === 'started' ? (
        <Text variant="caption" color="inkSubtle" maxFontSizeMultiplier={1.2}>
          {number}
        </Text>
      ) : null}
    </View>
  )
}

/** The line between nodes. It takes the height left in its column and fills green from the top. */
export function Rail({ done, style }: { done: boolean; style?: StyleProp<ViewStyle> }) {
  const { colors, size } = useTheme()
  const motion = useMotion()
  const filled = useSharedValue(done ? 1 : 0)
  useEffect(() => {
    filled.set(motion.timing(motion.duration.slow)(done ? 1 : 0))
  }, [done, motion, filled])
  const grow = useAnimatedStyle(() => ({ transform: [{ scaleY: filled.get() }] }))
  return (
    <View collapsable={false} style={[styles.rail, { width: size.node.rail, backgroundColor: colors.track }, style]}>
      <Animated.View
        collapsable={false}
        style={[StyleSheet.absoluteFill, styles.fromTop, { backgroundColor: colors.tone.green.solid }, grow]}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  halo: { position: 'absolute' },
  rail: { flex: 1, alignSelf: 'center' },
  fromTop: { transformOrigin: 'top' },
})
