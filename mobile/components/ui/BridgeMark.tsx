import { useEffect } from 'react'
import Animated, { useAnimatedProps, useDerivedValue, useSharedValue, type SharedValue } from 'react-native-reanimated'
import Svg, { G, Path } from 'react-native-svg'
import { useMotion, useTheme } from '@/theme'
import { arch, deck, hangers, wordmarkPaths } from './bridgeGeometry'

const AnimatedPath = Animated.createAnimatedComponent(Path)

export type BridgeMarkProps = {
  width?: number
  tone?: 'accent' | 'white' | 'muted'
  /** Overrides the tone */
  color?: string
  /** 0 to 1: the arch is drawn, then the hangers left to right. Left out, the mark is complete. */
  progress?: number | SharedValue<number>
  wordmark?: boolean
  testID?: string
}

// The arch's outer edge, left foot to right foot: the last run of the outline after its left toe
const EDGE = `M11.8 92.8${arch.slice(arch.lastIndexOf('h-7.6') + 5, -1)}`
const EDGE_LENGTH = 346

// Parts of the 0 to 1 run
const ARCH_END = 0.7
const HANGERS_FROM = 0.6
const HANGER_FADE = 0.12

const part = (p: number, from: number, to: number) => {
  'worklet'
  return Math.min(1, Math.max(0, (p - from) / (to - from)))
}

export function BridgeMark({ width, tone = 'accent', color, progress, wordmark = false, testID }: BridgeMarkProps) {
  const { colors, size } = useTheme()
  const w = width ?? size.illustration.width
  const box = { width: 288.5, height: wordmark ? 111 : 90 }
  const fill = color ?? { accent: colors.accent, white: colors.hero.ink, muted: colors.faint }[tone]
  return (
    <Svg
      testID={testID}
      width={w}
      height={(w * box.height) / box.width}
      viewBox={`5.25 4.5 ${box.width} ${box.height}`}
      accessibilityRole="image"
      accessibilityLabel="Tyne Tees Damp Proofing"
    >
      {progress === undefined ? (
        <G>
          {[arch, deck, ...hangers, ...(wordmark ? wordmarkPaths : [])].map((d) => (
            <Path key={d} d={d} fill={fill} />
          ))}
        </G>
      ) : (
        <Drawing progress={progress} fill={fill} wordmark={wordmark} />
      )}
    </Svg>
  )
}

type DrawingProps = { progress: number | SharedValue<number>; fill: string; wordmark: boolean }

function Drawing({ progress, fill, wordmark }: DrawingProps) {
  const p = useDerivedValue(() => (typeof progress === 'number' ? progress : progress.get()), [progress])
  const trace = useAnimatedProps(() => ({
    strokeDashoffset: EDGE_LENGTH * (1 - part(p.get(), 0, ARCH_END)),
    // The line hands over to the exact shape
    opacity: 1 - part(p.get(), ARCH_END, 0.85),
  }))
  const solid = useAnimatedProps(() => ({ opacity: part(p.get(), ARCH_END - 0.1, 0.85) }))
  const base = useAnimatedProps(() => ({ opacity: part(p.get(), 0, 0.2) }))
  const last = useAnimatedProps(() => ({ opacity: part(p.get(), 0.85, 1) }))
  return (
    <G>
      <AnimatedPath d={deck} fill={fill} animatedProps={base} />
      <AnimatedPath
        d={EDGE}
        fill="none"
        stroke={fill}
        strokeWidth={3}
        strokeDasharray={[EDGE_LENGTH, EDGE_LENGTH]}
        animatedProps={trace}
      />
      <AnimatedPath d={arch} fill={fill} animatedProps={solid} />
      {hangers.map((d, i) => (
        <Hanger
          key={d}
          d={d}
          fill={fill}
          p={p}
          from={HANGERS_FROM + (i * (1 - HANGERS_FROM - HANGER_FADE)) / (hangers.length - 1)}
        />
      ))}
      {wordmark ? wordmarkPaths.map((d) => <AnimatedPath key={d} d={d} fill={fill} animatedProps={last} />) : null}
    </G>
  )
}

function Hanger({ d, fill, p, from }: { d: string; fill: string; p: SharedValue<number>; from: number }) {
  const shown = useAnimatedProps(() => ({ opacity: part(p.get(), from, from + HANGER_FADE) }))
  return <AnimatedPath d={d} fill={fill} animatedProps={shown} />
}

/** The mark drawing itself once; complete at once when motion is reduced. */
export function BridgeDraw(props: Omit<BridgeMarkProps, 'progress'>) {
  const motion = useMotion()
  const progress = useSharedValue(motion.reduced ? 1 : 0)
  useEffect(() => {
    progress.set(motion.timing(motion.duration.bridge)(1))
  }, [motion, progress])
  return <BridgeMark {...props} progress={progress} />
}
