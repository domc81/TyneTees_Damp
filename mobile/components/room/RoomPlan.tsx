// The room as a drawing: tap a wall to work on it.
import { planGeometry, wallIssues, type CaptureRoom, type CaptureWall, type WallSide } from '@core'
import { useEffect, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Line, Rect } from 'react-native-svg'
import { haptics, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import { formatNumber, issueInfo, topReading, wallSpoken } from './model'
import { DEPTH, layoutPlan, MARGIN, MAX_DRAW_HEIGHT, sideBox } from './planLayout'

const AnimatedLine = Animated.createAnimatedComponent(Line)
const AnimatedRect = Animated.createAnimatedComponent(Rect)
const SIDES: WallSide[] = ['front', 'right', 'rear', 'left']

type Size = { card: number; w: SharedValue<number>; h: SharedValue<number> }

function useEased(value: number) {
  const { motion } = useTheme()
  const reduced = useReducedMotion()
  const shared = useSharedValue(value)
  useEffect(() => {
    shared.set(reduced ? value : withSpring(value, motion.spring))
  }, [value, reduced, motion, shared])
  return shared
}

function ends(side: WallSide, card: number, w: number, h: number, shift: number) {
  'worklet'
  const left = (card - w) / 2
  const right = left + w
  const top = MARGIN.y
  const bottom = top + h
  if (side === 'front') return { x1: left, y1: bottom + shift, x2: right, y2: bottom + shift }
  if (side === 'rear') return { x1: left, y1: top + shift, x2: right, y2: top + shift }
  if (side === 'left') return { x1: left + shift, y1: top, x2: left + shift, y2: bottom }
  return { x1: right + shift, y1: top, x2: right + shift, y2: bottom }
}

type SideLineProps = Size & {
  side: WallSide
  colour: string
  thickness: number
  shift?: number
  dash?: string
  cap?: 'round' | 'butt'
}

function SideLine({ side, card, w, h, colour, thickness, shift = 0, dash, cap = 'round' }: SideLineProps) {
  const animatedProps = useAnimatedProps(() => ends(side, card, w.get(), h.get(), shift))
  return (
    <AnimatedLine
      animatedProps={animatedProps}
      stroke={colour}
      strokeWidth={thickness}
      strokeLinecap={cap}
      strokeDasharray={dash}
    />
  )
}

function Area({ side, card, w, h, children }: Size & { side: WallSide; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const box = sideBox(side, card, w.get(), h.get())
    return { left: box.x, top: box.y, width: box.width, height: box.height }
  })
  return <Animated.View style={[styles.abs, style]}>{children}</Animated.View>
}

/** Issue letters and the highest reading, just inside the wall. */
function Badges({ wall, column }: { wall: CaptureWall; column?: boolean }) {
  const { colors, radius, space } = useTheme()
  const top = topReading(wall)
  if (!wall.affected.length && top === undefined) return null
  const pill = (key: string, text: string, bg: string, ink: string) => (
    <View key={key} style={{ backgroundColor: bg, borderRadius: radius.pill, paddingHorizontal: space.sm - space.xxs }}>
      <Text variant="caption" maxFontSizeMultiplier={1.2} style={{ color: ink }}>
        {text}
      </Text>
    </View>
  )
  return (
    <View style={[column ? styles.column : styles.row, { gap: space.xxs }]}>
      {wall.affected.map((issue) =>
        pill(issue, issueInfo(issue).letter, colors.tone[issue].soft, colors.tone[issue].ink)
      )}
      {top === undefined ? null : pill('reading', `${formatNumber(top)}%`, colors.surface, colors.ink)}
    </View>
  )
}

function WallTarget({ wall, side, onPress }: { wall: CaptureWall; side: WallSide; onPress?: () => void }) {
  const { space, size } = useTheme()
  const half = DEPTH / 2
  const across = side === 'front' || side === 'rear'
  const off = half + space.sm
  // Side badges hang just inside the wall line, whatever they measure
  const hang = half - space.sm - size.targetSm
  const align = {
    rear: { justifyContent: 'flex-end', alignItems: 'center', paddingBottom: off },
    front: { justifyContent: 'flex-start', alignItems: 'center', paddingTop: off },
    left: { justifyContent: 'center', alignItems: 'flex-end', paddingRight: off },
    right: { justifyContent: 'center', alignItems: 'flex-start', paddingLeft: off },
  } as const
  const badge = {
    rear: { top: MARGIN.y + space.sm, left: 0, right: 0, alignItems: 'center' },
    front: { bottom: MARGIN.y + space.sm, left: 0, right: 0, alignItems: 'center' },
    left: { right: hang, width: size.targetSm, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'flex-start' },
    right: { left: hang, width: size.targetSm, top: 0, bottom: 0, justifyContent: 'center', alignItems: 'flex-end' },
  } as const
  const length = `${formatNumber(wall.length_m)} m`
  return (
    <Pressable
      testID={`plan-wall-${side}`}
      accessibilityRole="button"
      accessibilityLabel={wallSpoken(wall, side)}
      onPress={() => {
        haptics.tap()
        onPress?.()
      }}
      style={[styles.fill, align[side]]}
    >
      {across ? (
        <Text variant="caption" color="inkMuted" numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {wall.label} · {length}
        </Text>
      ) : (
        <View style={side === 'left' ? styles.end : styles.start}>
          <Text variant="caption" color="inkMuted" numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {wall.label}
          </Text>
          <Text variant="caption" color="inkMuted" numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {length}
          </Text>
        </View>
      )}
      <View pointerEvents="none" style={[styles.abs, badge[side]]}>
        <Badges wall={wall} column={!across} />
      </View>
    </Pressable>
  )
}

export type RoomPlanProps = {
  room: CaptureRoom
  /** A small still picture with no words */
  thumbnail?: boolean
  onWall?: (wallId: string) => void
  onRestore?: (side: WallSide) => void
  /** Sits in the middle of an unmeasured room */
  children?: ReactNode
}

export function RoomPlan(props: RoomPlanProps) {
  return props.thumbnail ? <Thumbnail room={props.room} /> : <FullPlan {...props} />
}

function Thumbnail({ room }: { room: CaptureRoom }) {
  const { colors, size, space } = useTheme()
  const box = size.key
  const g = planGeometry(room, { width: box, height: box, minSide: size.icon.md })
  const x0 = (box - g.width) / 2 + space.xs
  const y0 = (box - g.height) / 2 + space.xs
  const drawn = g.walls.length + g.open.length > 0
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={box + space.sm} height={box + space.sm}>
        <Rect
          x={x0}
          y={y0}
          width={g.width}
          height={g.height}
          fill={colors.sunken}
          stroke={drawn ? 'none' : colors.inkMuted}
          strokeDasharray={[space.xs, space.xs]}
        />
        {g.walls.map((line) => {
          const issue = wallIssues(room, room.walls[line.index])[0]
          return (
            <Line
              key={line.wallId}
              x1={x0 + line.x1}
              y1={y0 + line.y1}
              x2={x0 + line.x2}
              y2={y0 + line.y2}
              stroke={issue ? colors.tone[issue].solid : colors.ink}
              strokeWidth={issue ? space.xs : space.xxs}
              strokeLinecap="round"
            />
          )
        })}
      </Svg>
    </View>
  )
}

function FullPlan({ room, onWall, onRestore, children }: RoomPlanProps) {
  const { colors, radius, space, size } = useTheme()
  const window = useWindowDimensions().width
  const [measured, setMeasured] = useState<number>()
  // Screen gutters and card padding, until the card has been laid out
  const card = measured ?? Math.min(window, size.contentMax) - space.xxxl - space.xxl
  const g = layoutPlan(room, card)
  const w = useEased(g.width)
  const h = useEased(g.height)
  const shared = { card, w, h }
  const thickness = space.md - space.xxs
  const ghost = !g.walls.length && !g.open.length

  const height = useAnimatedStyle(() => ({ height: h.get() + MARGIN.y * 2 }))
  const floor = useAnimatedProps(() => ({ x: (card - w.get()) / 2, width: w.get(), height: h.get() }))
  const middle = useAnimatedStyle(() => ({
    left: (card - w.get()) / 2,
    width: w.get(),
    top: MARGIN.y,
    height: h.get(),
  }))

  return (
    <View
      testID="room-plan"
      onLayout={(e) => setMeasured(e.nativeEvent.layout.width || undefined)}
    >
      <Animated.View style={[styles.clip, height]}>
        <Svg width={card} height={MAX_DRAW_HEIGHT + MARGIN.y * 2}>
          <AnimatedRect animatedProps={floor} y={MARGIN.y} fill={colors.sunken} />
          {ghost
            ? SIDES.map((side) => (
                <SideLine
                  key={side}
                  {...shared}
                  side={side}
                  colour={colors.inkMuted}
                  thickness={size.stroke}
                  dash={`${space.sm} ${space.sm}`}
                />
              ))
            : null}
          {g.open.map(({ side }) => (
            <SideLine
              key={side}
              {...shared}
              side={side}
              colour={colors.inkMuted}
              thickness={size.stroke + 1}
              dash={`1 ${space.sm}`}
            />
          ))}
          {g.walls.map(({ wallId, index, side }) => {
            const issues = wallIssues(room, room.walls[index])
            const colours = issues.length ? issues.map((i) => colors.tone[i].solid) : [colors.ink]
            // Several issues: parallel stripes across the wall's thickness
            const stripe = thickness / colours.length
            return colours.map((colour, i) => (
              <SideLine
                key={`${wallId}-${i}`}
                {...shared}
                side={side!}
                colour={colour}
                thickness={stripe}
                shift={(i - (colours.length - 1) / 2) * stripe}
                cap={colours.length > 1 ? 'butt' : 'round'}
              />
            ))
          })}
        </Svg>
        {g.walls.map(({ wallId, index, side }) => (
          <Area key={wallId} {...shared} side={side!}>
            <WallTarget
              wall={{ ...room.walls[index], affected: wallIssues(room, room.walls[index]) }}
              side={side!} onPress={() => onWall?.(wallId)} />
          </Area>
        ))}
        {g.open.map(({ side }) => (
          <Area key={side} {...shared} side={side}>
            <Pressable
              testID={`plan-restore-${side}`}
              accessibilityRole="button"
              accessibilityLabel={`Put back the ${side} wall`}
              onPress={() => onRestore?.(side)}
              style={[styles.fill, styles.centre]}
            >
              {/* Its own ground, so the dotted line does not run through the words */}
              <View style={{ backgroundColor: colors.surface, borderRadius: radius.sm, paddingHorizontal: space.xs }}>
                <Text variant="caption" color="accentInk" maxFontSizeMultiplier={1.3}>
                  Put back
                </Text>
              </View>
            </Pressable>
          </Area>
        ))}
        {children ? (
          <Animated.View pointerEvents="box-none" style={[styles.abs, styles.centre, middle]}>
            {children}
          </Animated.View>
        ) : null}
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  clip: { overflow: 'hidden' },
  fill: { flex: 1 },
  centre: { alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center' },
  column: { alignItems: 'center' },
  start: { alignItems: 'flex-start' },
  end: { alignItems: 'flex-end' },
})
