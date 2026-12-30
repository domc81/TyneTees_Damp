// The submission moment: the bridge draws, a ring closes, and it says honestly where the survey is.
import { StatusBar } from 'expo-status-bar'
import { CloudOff, CloudUpload } from 'lucide-react-native'
import { useEffect, useRef, useState } from 'react'
import { ScrollView, StyleSheet, View } from 'react-native'
import Animated, { FadeIn, FadeInDown, useAnimatedProps, useSharedValue, withDelay } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import Svg, { Circle, Path } from 'react-native-svg'
import { BridgeDraw, Button, haptics, HeroFill, Numeral, PressableScale, Text } from '@/components/ui'
import { useMotion, useTheme } from '@/theme'

export type Phase = 'sent' | 'sending' | 'saved'

export const TITLES: Record<Phase, string> = {
  sent: 'Sent to the office',
  sending: 'Sending to the office',
  saved: 'Saved. It will send when you have signal',
}

const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const AnimatedPath = Animated.createAnimatedComponent(Path)

function Ring({ phase, delay }: { phase: Phase; delay: number }) {
  const { colors, size } = useTheme()
  const motion = useMotion()
  const box = size.emptyTile
  const stroke = size.ring.largeStroke * 0.8
  const r = (box - stroke) / 2
  const c = box / 2
  const around = 2 * Math.PI * r
  const tick = `M${box * 0.32} ${box * 0.52}L${box * 0.45} ${box * 0.64}L${box * 0.69} ${box * 0.39}`
  const tickLength = box * (Math.hypot(0.13, 0.12) + Math.hypot(0.24, 0.25)) + 1
  const closed = useSharedValue(motion.reduced ? 1 : 0)
  const drawn = useSharedValue(motion.reduced ? 1 : 0)
  useEffect(() => {
    if (motion.reduced) {
      closed.set(1)
      drawn.set(1)
      return
    }
    closed.set(0)
    drawn.set(0)
    closed.set(withDelay(delay, motion.timing(motion.duration.ring)(1)))
    drawn.set(withDelay(delay + motion.duration.ring - motion.duration.slow, motion.timing(motion.duration.slow)(1)))
  }, [phase, delay, motion, closed, drawn])

  const arc = useAnimatedProps(() => ({ strokeDashoffset: around * (1 - closed.get()) }))
  const mark = useAnimatedProps(() => ({ strokeDashoffset: tickLength * (1 - drawn.get()) }))
  const Icon = phase === 'saved' ? CloudOff : CloudUpload
  const tone = phase === 'sent' ? colors.tone.green.solid : colors.tone.amber.solid
  return (
    <View testID={`ring-${phase}`} collapsable={false} style={[styles.centre, { width: box, height: box }]}>
      <Svg width={box} height={box} style={StyleSheet.absoluteFill}>
        <Circle cx={c} cy={c} r={r} stroke={colors.heroTrack} strokeWidth={stroke} fill="none" />
        {phase === 'sending' ? null : (
          <AnimatedCircle
            cx={c}
            cy={c}
            r={r}
            transform={`rotate(-90 ${c} ${c})`}
            stroke={tone}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeDasharray={[around, around]}
            fill="none"
            animatedProps={arc}
          />
        )}
        {phase === 'sent' ? (
          <AnimatedPath
            d={tick}
            stroke={colors.hero.ink}
            strokeWidth={stroke}
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray={[tickLength, tickLength]}
            fill="none"
            animatedProps={mark}
          />
        ) : null}
      </Svg>
      {phase === 'sent' ? null : <Icon size={size.icon.xl} color={colors.hero.ink} />}
    </View>
  )
}

/** Counts up from nothing once the cells have arrived. */
function useCount(to: number, delay: number) {
  const motion = useMotion()
  const [shown, setShown] = useState(motion.reduced ? to : 0)
  useEffect(() => {
    if (motion.reduced) return
    const steps = Math.max(1, Math.min(to, 12))
    let step = 0
    let ticking: ReturnType<typeof setInterval> | undefined
    const start = setTimeout(() => {
      ticking = setInterval(() => {
        step++
        setShown(Math.round((to * step) / steps))
        if (step >= steps) clearInterval(ticking)
      }, motion.duration.count / steps)
    }, delay)
    return () => {
      clearTimeout(start)
      clearInterval(ticking)
    }
  }, [to, delay, motion])
  return motion.reduced ? to : shown
}

function Cell({ value, caption, delay }: { value: number; caption: string; delay: number }) {
  const { space } = useTheme()
  const shown = useCount(value, delay)
  return (
    <View accessible accessibilityLabel={`${value} ${caption}`} style={[styles.cell, { gap: space.xxs }]}>
      <Numeral value={shown} color="heroInk" roll={false} />
      <Text variant="overline" color="heroInkMuted" style={styles.text}>
        {caption}
      </Text>
    </View>
  )
}

export function Moment({
  phase,
  name,
  stats,
  onDone,
  onView,
}: {
  phase: Phase
  name: string
  stats: { value: number; caption: string }[]
  onDone: () => void
  onView: () => void
}) {
  const { colors, radius, space, size, gap } = useTheme()
  const motion = useMotion()
  const insets = useSafeAreaInsets()
  const [first] = useState(phase)
  const { duration, rise } = motion

  const felt = useRef<Phase>(undefined)
  useEffect(() => {
    if (felt.current === phase) return
    felt.current = phase
    if (phase === 'sent') haptics.celebrate()
    else if (phase === 'saved') haptics.commit()
  }, [phase])

  // Only the first arrival is staged; a later change of state shows at once
  const later = (ms: number) => (phase === first ? ms : 0)
  const enter = (ms: number) =>
    motion.reduced
      ? FadeIn.duration(duration.fast)
      : FadeInDown.delay(ms)
          .duration(duration.base)
          .withInitialValues({ transform: [{ translateY: rise }] })
  const ringAt = duration.ring
  const titleAt = ringAt + duration.base * 2
  const view = phase === 'sent' ? 'View what was sent' : 'View what will be sent'
  const buttonsAt = titleAt + duration.base * 2

  return (
    <Animated.View
      testID="moment"
      collapsable={false}
      entering={FadeIn.duration(motion.reduced ? duration.fast : duration.base)}
      style={[styles.fill, { backgroundColor: colors.hero.from }]}
    >
      <StatusBar style="light" />
      <HeroFill />
      <ScrollView
        contentContainerStyle={[
          styles.grow,
          {
            paddingTop: insets.top + space.huge,
            paddingBottom: insets.bottom + space.lg,
            paddingHorizontal: gap.gutter,
            gap: space.xxl,
          },
        ]}
      >
        <View style={[styles.body, { gap: space.xxl }]}>
          <BridgeDraw tone="white" />
          <Ring phase={phase} delay={later(ringAt)} />
          <Animated.View key={phase} collapsable={false} entering={enter(later(titleAt))} style={{ gap: space.sm }}>
            <Text variant="display" color="heroInk" accessibilityRole="header" style={styles.text}>
              {TITLES[phase]}
            </Text>
            {name ? (
              <Text color="heroInkMuted" style={styles.text}>
                {name}
              </Text>
            ) : null}
          </Animated.View>
          <Animated.View collapsable={false} entering={enter(titleAt)} style={[styles.stats, { gap: space.sm }]}>
            {stats.map((s, i) => (
              <Cell key={i} value={s.value} caption={s.caption} delay={titleAt} />
            ))}
          </Animated.View>
        </View>
        <Animated.View collapsable={false} entering={enter(buttonsAt)} style={[styles.actions, { gap: gap.row }]}>
          <Button testID="moment-done" variant="hero" label="Back to today" onPress={onDone} />
          <PressableScale
            testID="moment-view"
            accessibilityRole="button"
            accessibilityLabel={view}
            haptic="tap"
            onPress={onView}
            style={(pressed) => [
              styles.centre,
              {
                minHeight: size.targetSm,
                borderRadius: radius.lg,
                backgroundColor: pressed ? colors.heroWell : 'transparent',
              },
            ]}
          >
            <Text variant="button" color="heroInk" style={styles.text}>
              {view}
            </Text>
          </PressableScale>
        </Animated.View>
      </ScrollView>
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  grow: { flexGrow: 1 },
  body: { flexGrow: 1, alignItems: 'center', justifyContent: 'center' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  text: { textAlign: 'center' },
  stats: { flexDirection: 'row', alignSelf: 'stretch' },
  cell: { flex: 1, alignItems: 'center' },
  actions: { alignSelf: 'stretch' },
})
