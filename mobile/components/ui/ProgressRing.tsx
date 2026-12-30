import { useEffect } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated'
import Svg, { Circle, Path } from 'react-native-svg'
import { useMotion, useTheme } from '@/theme'
import { Numeral } from './Numeral'

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const AnimatedPath = Animated.createAnimatedComponent(Path)

export type ProgressRingProps = {
  done: number
  total: number
  size?: 'large' | 'small'
  /** On the navy surfaces */
  onHero?: boolean
  /** A figure for the middle other than `done`, e.g. how many are left; `label` is what is spoken */
  centre?: { value: number; unit: string; label: string }
  testID?: string
}

export function ProgressRing({ done, total, size: kind = 'large', onHero = false, centre, testID }: ProgressRingProps) {
  const { colors, size } = useTheme()
  const motion = useMotion()
  const large = kind === 'large'
  const box = size.ring[kind]
  const stroke = large ? size.ring.largeStroke : size.ring.smallStroke
  const r = (box - stroke) / 2
  const c = box / 2
  const around = 2 * Math.PI * r
  const fraction = total > 0 ? Math.min(1, Math.max(0, done / total)) : 0
  const complete = fraction === 1
  // The tick is two straight strokes; its length is known so it can be drawn
  const tick = `M${box * 0.32} ${box * 0.52}L${box * 0.45} ${box * 0.64}L${box * 0.69} ${box * 0.39}`
  const tickLength = box * (Math.hypot(0.13, 0.12) + Math.hypot(0.24, 0.25)) + 1

  const progress = useSharedValue(0)
  const drawn = useSharedValue(0)
  useEffect(() => {
    progress.set(motion.timing(motion.duration.ring)(fraction))
    drawn.set(motion.timing(motion.duration.slow)(complete ? 1 : 0))
  }, [motion, fraction, complete, progress, drawn])

  const arc = useAnimatedProps(() => ({
    strokeDashoffset: around * (1 - progress.get()),
    // A round cap would leave a dot at zero
    opacity: progress.get() > 0 ? 1 : 0,
  }))
  const mark = useAnimatedProps(() => ({ strokeDashoffset: tickLength * (1 - drawn.get()) }))

  const ink = onHero ? 'heroInk' : 'ink'
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={centre?.label ?? `${done} of ${total} done`}
      accessibilityValue={{ min: 0, max: total, now: done }}
      style={[styles.box, { width: box, height: box }]}
    >
      <Svg width={box} height={box} style={StyleSheet.absoluteFill}>
        <Circle cx={c} cy={c} r={r} stroke={onHero ? colors.heroTrack : colors.sunken} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={c}
          cy={c}
          r={r}
          transform={`rotate(-90 ${c} ${c})`}
          stroke={complete ? colors.tone.green.solid : onHero ? colors.hero.ink : colors.accent}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={[around, around]}
          fill="none"
          animatedProps={arc}
        />
        {complete ? (
          <AnimatedPath
            d={tick}
            stroke={onHero ? colors.hero.ink : colors.tone.green.solid}
            strokeWidth={stroke * 0.8}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[tickLength, tickLength]}
            fill="none"
            animatedProps={mark}
          />
        ) : null}
      </Svg>
      {complete ? null : (
        <Numeral
          value={centre?.value ?? done}
          unit={centre?.unit ?? (large ? `of ${total}` : undefined)}
          size={large ? 'display' : 'small'}
          color={ink}
          roll={large}
        />
      )}
    </View>
  )
}

const styles = StyleSheet.create({ box: { alignItems: 'center', justifyContent: 'center' } })
