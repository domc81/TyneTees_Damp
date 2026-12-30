// The room as a drawing: tap a wall to work on it.
import { planGeometry, wallIssues, wallSide, type CaptureRoom, type WallSide } from '@core'
import type { IssueType } from '../../../survey-system/src/types/survey-wizard.types'
import { useEffect, useId, useState, type ReactNode } from 'react'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import Animated, {
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  type SharedValue,
} from 'react-native-reanimated'
import Svg, { Circle, Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg'
import { haptics, Numeral, Text } from '@/components/ui'
import { useMotion, useTheme } from '@/theme'
import { issueInfo, wallSpoken } from './model'
import { usePaper } from './Paper'
import { CANVAS, PLAN_TEXT_CAP, planHeight, planScene, sideBox, WALL, type PlanItem } from './planLayout'

const AnimatedLine = Animated.createAnimatedComponent(Line)
const AnimatedRect = Animated.createAnimatedComponent(Rect)
const AnimatedCircle = Animated.createAnimatedComponent(Circle)
const SIDES: WallSide[] = ['front', 'right', 'rear', 'left']
/** The order the walls draw themselves in. */
const CLOCKWISE: WallSide[] = ['rear', 'right', 'front', 'left']
const UNDERLAY = 0.28
const DIMMED = 0.6

type Size = {
  card: number
  canvas: number
  w: SharedValue<number>
  h: SharedValue<number>
}

function useEased(value: number) {
  const motion = useMotion()
  const shared = useSharedValue(value)
  useEffect(() => {
    shared.set(motion.spring('gentle')(value))
  }, [value, motion, shared])
  return shared
}

/** Both ends of a side, running clockwise round the room. */
function ends(side: WallSide, card: number, canvas: number, w: number, h: number, shift: number) {
  'worklet'
  const left = (card - w) / 2
  const right = left + w
  const top = (canvas - h) / 2
  const bottom = top + h
  if (side === 'front') return { x1: right, y1: bottom + shift, x2: left, y2: bottom + shift }
  if (side === 'rear') return { x1: left, y1: top + shift, x2: right, y2: top + shift }
  if (side === 'left') return { x1: left + shift, y1: bottom, x2: left + shift, y2: top }
  return { x1: right + shift, y1: top, x2: right + shift, y2: bottom }
}

type SideLineProps = Size & {
  side: WallSide
  colour: string
  thickness: number
  shift?: number
  dash?: string
  opacity?: number
  /** 0 to 4: how much of the room has been drawn */
  drawn?: SharedValue<number>
  pulse?: SharedValue<number>
}

function SideLine(props: SideLineProps) {
  const { side, card, canvas, w, h, colour, thickness, shift = 0, dash, opacity = 1, drawn, pulse } = props
  const animatedProps = useAnimatedProps(() => {
    const line = ends(side, card, canvas, w.get(), h.get(), shift)
    const part = drawn ? Math.min(1, Math.max(0, drawn.get() - CLOCKWISE.indexOf(side))) : 1
    const lift = pulse ? Math.sin(Math.PI * pulse.get()) * UNDERLAY : 0
    return {
      x1: line.x1,
      y1: line.y1,
      x2: line.x1 + (line.x2 - line.x1) * part,
      y2: line.y1 + (line.y2 - line.y1) * part,
      strokeOpacity: opacity + lift,
    }
  })
  return (
    <AnimatedLine
      animatedProps={animatedProps}
      stroke={colour}
      strokeWidth={thickness}
      strokeLinecap="butt"
      strokeDasharray={dash}
    />
  )
}

function Node({ side, card, canvas, w, h, end }: Size & { side: WallSide; end: 1 | 2 }) {
  const { colors, size, space } = useTheme()
  const animatedProps = useAnimatedProps(() => {
    const line = ends(side, card, canvas, w.get(), h.get(), 0)
    return end === 1 ? { cx: line.x1, cy: line.y1 } : { cx: line.x2, cy: line.y2 }
  })
  return (
    <AnimatedCircle
      animatedProps={animatedProps}
      r={(space.md + space.xxs) / 2}
      fill={colors.accent}
      stroke={colors.onAccent}
      strokeWidth={size.stroke}
    />
  )
}

/** A square where two walls meet, so their square ends join cleanly. */
function Corner({ at, card, canvas, w, h, colour, drawn }: Size & { at: number; colour: string; drawn: SharedValue<number> }) {
  const animatedProps = useAnimatedProps(() => ({
    x: (card - w.get()) / 2 + (at === 1 || at === 2 ? w.get() : 0) - WALL / 2,
    y: (canvas - h.get()) / 2 + (at > 1 ? h.get() : 0) - WALL / 2,
    opacity: Math.min(1, Math.max(0, drawn.get() - at + 1)),
  }))
  return <AnimatedRect animatedProps={animatedProps} width={WALL} height={WALL} fill={colour} />
}

/** The soft shading on the room side of an affected wall. */
function Band({ side, card, canvas, w, h, fill }: Size & { side: WallSide; fill: string }) {
  const { space } = useTheme()
  const depth = space.xl
  const animatedProps = useAnimatedProps(() => {
    const x = (card - w.get()) / 2 + WALL / 2
    const y = (canvas - h.get()) / 2 + WALL / 2
    const width = Math.max(0, w.get() - WALL)
    const height = Math.max(0, h.get() - WALL)
    if (side === 'rear') return { x, y, width, height: depth }
    if (side === 'front') return { x, y: y + height - depth, width, height: depth }
    if (side === 'left') return { x, y, width: depth, height }
    return { x: x + width - depth, y, width: depth, height }
  })
  return <AnimatedRect animatedProps={animatedProps} fill={fill} />
}

const BAND_VECTOR = {
  rear: { x1: 0, y1: 0, x2: 0, y2: 1 },
  front: { x1: 0, y1: 1, x2: 0, y2: 0 },
  left: { x1: 0, y1: 0, x2: 1, y2: 0 },
  right: { x1: 1, y1: 0, x2: 0, y2: 0 },
}

function Area({ side, card, canvas, w, h, children }: Size & { side: WallSide; children: ReactNode }) {
  const style = useAnimatedStyle(() => {
    const box = sideBox(side, card, w.get(), h.get(), (canvas - h.get()) / 2)
    return { left: box.x, top: box.y, width: box.width, height: box.height }
  })
  return <Animated.View style={[styles.abs, style]}>{children}</Animated.View>
}

/** Holds a label at its place, gliding there when the room is resized. */
function Glide({
  x,
  y,
  width,
  height,
  children,
}: {
  x: number
  y: number
  width: number
  height: number
  children: ReactNode
}) {
  const left = useEased(x)
  const top = useEased(y)
  const style = useAnimatedStyle(() => ({ transform: [{ translateX: left.get() }, { translateY: top.get() }] }))
  return (
    <Animated.View
      collapsable={false}
      pointerEvents="none"
      style={[styles.abs, styles.centre, styles.origin, { width, height }, style]}
    >
      {children}
    </Animated.View>
  )
}

function Label({ item }: { item: PlanItem }) {
  const { colors, radius, space, size, level } = useTheme()
  switch (item.kind) {
    case 'pill':
      return (
        <View
          style={[
            styles.fill,
            styles.centre,
            styles.stretch,
            {
              borderRadius: radius.pill,
              borderWidth: size.hairline,
              borderColor: colors.hairline,
              backgroundColor: level.raised.backgroundColor,
            },
          ]}
        >
          <Numeral value={item.text} unit="m" size="small" />
        </View>
      )
    case 'area':
      return <Numeral value={item.text} unit="m²" size={item.numeral} testID="plan-area" />
    case 'badge':
      return (
        <View
          style={[
            styles.fill,
            styles.centre,
            styles.stretch,
            {
              flexDirection: item.height > item.width ? 'column' : 'row',
              gap: space.xxs,
              borderRadius: radius.xs,
              backgroundColor: colors.tone[item.issues[0]].soft,
            },
          ]}
        >
          {item.issues.map((issue) => (
            <Text key={issue} variant="overline" color={issue} maxFontSizeMultiplier={PLAN_TEXT_CAP}>
              {issueInfo(issue).letter}
            </Text>
          ))}
          {item.more ? (
            <Text variant="overline" color={item.issues[0]} maxFontSizeMultiplier={PLAN_TEXT_CAP} style={styles.figures}>
              {`+${item.more}`}
            </Text>
          ) : null}
        </View>
      )
    case 'reading':
      return (
        <View
          style={[
            styles.fill,
            styles.centre,
            styles.stretch,
            {
              borderRadius: radius.pill,
              borderWidth: size.stroke,
              borderColor: colors.inkMuted,
              backgroundColor: colors.surface,
            },
          ]}
        >
          <Text variant="overline" maxFontSizeMultiplier={PLAN_TEXT_CAP} numberOfLines={1} style={styles.figures}>
            {item.text}
          </Text>
        </View>
      )
    case 'wallName':
      return (
        // Laid out flat, then turned to read up a side wall
        <View
          style={[
            styles.centre,
            item.upright
              ? { width: item.height, height: item.width, transform: [{ rotate: '-90deg' }] }
              : { width: item.width, height: item.height },
          ]}
        >
          <Text variant="overline" color="inkMuted" numberOfLines={1} maxFontSizeMultiplier={PLAN_TEXT_CAP}>
            {item.text}
          </Text>
        </View>
      )
    case 'ceiling':
      return (
        <Text
          variant="caption"
          color="inkMuted"
          numberOfLines={1}
          maxFontSizeMultiplier={PLAN_TEXT_CAP}
          style={{ paddingHorizontal: space.xxs }}
        >
          {item.text}
        </Text>
      )
    case 'putback':
      return null
  }
}

export type RoomPlanProps = {
  room: CaptureRoom
  /** A small still picture with no words */
  thumbnail?: boolean
  /** Walls a thumbnail bands because work is planned on them */
  treated?: string[]
  /** Edge of the thumbnail */
  thumbSize?: number
  /** The wall being worked on: it is underlaid and the others step back */
  selected?: string
  /** Sides being measured, underlaid even before the walls exist */
  highlight?: WallSide[]
  onWall?: (wallId: string) => void
  /** A small plan for choosing walls: only the chosen ones are coloured, and only the lengths shown */
  pick?: { chosen: string[]; issue: IssueType | 'property'; testID: string }
  onRestore?: (side: WallSide) => void
  /** Sits in the middle of an unmeasured room */
  children?: ReactNode
}

export function RoomPlan(props: RoomPlanProps) {
  return props.thumbnail ? <Thumbnail {...props} /> : <FullPlan {...props} />
}

function Thumbnail({ room, selected, treated, thumbSize }: RoomPlanProps) {
  const { colors, size, space } = useTheme()
  const edge = thumbSize ?? space.giant
  const pad = space.sm
  const g = planGeometry(room, { width: edge - pad * 2, height: edge - pad * 2, minSide: size.icon.md })
  const x0 = (edge - g.width) / 2
  const y0 = (edge - g.height) / 2
  const drawn = g.walls.length + g.open.length > 0
  const chosen = g.walls.find((line) => line.wallId === selected)
  const banded = g.walls.filter((line) => line === chosen || treated?.includes(line.wallId))
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={edge} height={edge}>
        <Rect
          x={x0}
          y={y0}
          width={g.width}
          height={g.height}
          fill={colors.sunken}
          stroke={drawn ? 'none' : colors.inkMuted}
          strokeDasharray={[space.xs, space.xs]}
        />
        {banded.map((line) => (
          <Line
            key={`band-${line.wallId}`}
            testID={`band-${line.wallId}`}
            x1={x0 + line.x1}
            y1={y0 + line.y1}
            x2={x0 + line.x2}
            y2={y0 + line.y2}
            stroke={colors.accent}
            strokeOpacity={UNDERLAY}
            strokeWidth={space.md}
          />
        ))}
        {g.walls.map((line) => {
          const issue = wallIssues(room, room.walls[line.index])[0]
          return (
            <Line
              key={line.wallId}
              x1={x0 + line.x1}
              y1={y0 + line.y1}
              x2={x0 + line.x2}
              y2={y0 + line.y2}
              stroke={issue ? colors.tone[issue].solid : colors.plan.wall}
              strokeOpacity={selected && line.wallId !== selected ? DIMMED : 1}
              strokeWidth={issue ? space.xs : space.xxs}
              strokeLinecap="square"
            />
          )
        })}
        {chosen
          ? [
              [chosen.x1, chosen.y1],
              [chosen.x2, chosen.y2],
            ].map(([x, y], i) => <Circle key={i} cx={x0 + x} cy={y0 + y} r={space.xs} fill={colors.accent} />)
          : null}
      </Svg>
    </View>
  )
}

function FullPlan({ room, selected, highlight, onWall, onRestore, children, pick }: RoomPlanProps) {
  const { colors, radius, space, size, gap, level } = useTheme()
  const motion = useMotion()
  const window = useWindowDimensions()
  const uid = `plan${useId().replace(/:/g, '')}`
  const [measured, setMeasured] = useState<number>()
  // Screen gutters, until the card has been laid out
  const card = measured ?? Math.min(window.width, size.contentMax) - gap.gutter * 2
  const tallest = pick ? CANVAS.min : Math.min(CANVAS.max, Math.max(CANVAS.min, window.height * CANVAS.share))
  const canvas = planHeight(room, card, tallest, window.fontScale)
  const g = planScene(room, card, canvas, window.fontScale)
  const { paper, dots } = usePaper(card, canvas)
  const w = useEased(g.width)
  const h = useEased(g.height)
  const shared = { card, canvas, w, h }
  const ghost = !g.walls.length && !g.open.length

  // An unmeasured room has nothing drawn, so the first walls draw themselves in
  const drawn = useSharedValue(ghost ? 0 : CLOCKWISE.length)
  useEffect(() => {
    drawn.set(ghost ? 0 : motion.timing(motion.duration.slow * 1.5)(CLOCKWISE.length))
  }, [ghost, motion, drawn])

  const chosen = g.walls.find((line) => line.wallId === selected)?.side
  const marked = chosen ? [chosen] : (highlight ?? [])
  const markedKey = marked.join()
  const pulse = useSharedValue(1)
  useEffect(() => {
    if (!markedKey) return
    pulse.set(0)
    pulse.set(motion.timing(motion.duration.slow)(1))
  }, [markedKey, motion, pulse])

  const floor = useAnimatedProps(() => ({
    x: (card - w.get()) / 2,
    y: (canvas - h.get()) / 2,
    width: w.get(),
    height: h.get(),
  }))

  const walls = g.walls.map((line) => {
    const wall = room.walls[line.index]
    const chosenFor = pick && pick.issue !== 'property' && pick.chosen.includes(wall.id) ? [pick.issue] : []
    return {
      ...line,
      side: line.side!,
      wall: { ...wall, affected: pick ? chosenFor : wallIssues(room, wall) },
    }
  })
  const neutral = pick ? colors.faint : colors.plan.wall
  const items = pick ? g.items.filter((i) => i.kind === 'pill' || i.kind === 'wallName') : g.items
  const cornerColour = (a: WallSide, b: WallSide) => {
    const pair = walls.filter((x) => x.side === a || x.side === b)
    if (!pair.length) return undefined
    const issue = pair.flatMap((x) => x.wall.affected)[0]
    return issue ? colors.tone[issue].solid : neutral
  }

  return (
    <View
      testID={pick ? pick.testID : 'room-plan'}
      collapsable={false}
      onLayout={(e) => {
        const width = e.nativeEvent.layout.width - size.hairline * 2
        setMeasured(width > 0 ? width : undefined)
      }}
      style={[styles.clip, level.raised, { borderRadius: radius.card }]}
    >
      <View style={{ height: canvas }}>
        <Svg width={card} height={canvas}>
          {paper}
          <Defs>
            {walls.map(({ side, wall }) =>
              wall.affected.length ? (
                <LinearGradient key={side} id={`${uid}${side}`} {...BAND_VECTOR[side]}>
                  <Stop offset="0" stopColor={colors.tone[wall.affected[0]].soft} />
                  <Stop offset="1" stopColor={colors.tone[wall.affected[0]].soft} stopOpacity={0} />
                </LinearGradient>
              ) : null
            )}
          </Defs>
          {ghost ? null : (
            <>
              <AnimatedRect animatedProps={floor} fill={colors.plan.floor} />
              <AnimatedRect animatedProps={floor} fill={dots} opacity={0.5} />
            </>
          )}
          {walls.map(({ wallId, side, wall }) =>
            wall.affected.length ? <Band key={wallId} {...shared} side={side} fill={`url(#${uid}${side})`} /> : null
          )}
          {marked.map((side) => (
            <SideLine
              key={`under-${side}`}
              {...shared}
              side={side}
              colour={colors.accent}
              thickness={space.md + space.xxs}
              opacity={UNDERLAY}
              pulse={pulse}
            />
          ))}
          {ghost
            ? SIDES.map((side) => (
                <SideLine
                  key={side}
                  {...shared}
                  side={side}
                  colour={colors.plan.ghost}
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
              colour={colors.plan.open}
              thickness={size.stroke}
              dash={`${space.xxs} ${size.dot}`}
            />
          ))}
          {walls.map(({ wallId, side, wall }) => {
            const colours = wall.affected.length ? wall.affected.map((i) => colors.tone[i].solid) : [neutral]
            // Several issues: parallel stripes across the wall's thickness
            const stripe = WALL / colours.length
            return colours.map((colour, i) => (
              <SideLine
                key={`${wallId}-${i}`}
                {...shared}
                side={side}
                colour={colour}
                thickness={stripe}
                shift={(i - (colours.length - 1) / 2) * stripe}
                opacity={chosen && chosen !== side ? DIMMED : 1}
                drawn={drawn}
              />
            ))
          })}
          {CLOCKWISE.map((side, at) => {
            // Corners go rear-left, rear-right, front-right, front-left
            const colour = cornerColour(CLOCKWISE[(at + 3) % 4], side)
            return colour ? <Corner key={side} {...shared} at={at} colour={colour} drawn={drawn} /> : null
          })}
          {marked.flatMap((side) =>
            ([1, 2] as const).map((end) => <Node key={`${side}-${end}`} {...shared} side={side} end={end} />)
          )}
        </Svg>
        {walls.map(({ wallId, side, wall }) => (
          <Area key={wallId} {...shared} side={side}>
            <Pressable
              testID={pick ? `${pick.testID}-${side}` : `plan-wall-${side}`}
              accessibilityRole={pick ? 'checkbox' : 'button'}
              accessibilityLabel={wallSpoken(
                wall,
                wallSide(
                  room,
                  room.walls.findIndex((x) => x.id === wallId)
                )
              )}
              accessibilityState={
                pick ? { checked: pick.chosen.includes(wallId) } : { selected: wallId === selected }
              }
              onPress={() => {
                haptics.tap()
                onWall?.(wallId)
              }}
              style={styles.fill}
            />
          </Area>
        ))}
        {items.map((item) =>
          item.kind === 'putback' ? null : (
            <Glide key={item.key} x={item.x} y={item.y} width={item.width} height={item.height}>
              <Label item={item} />
            </Glide>
          )
        )}
        {g.open.map(({ side }) => {
          const chip = g.items.find((item) => item.kind === 'putback' && item.side === side)!
          return (
            <Area key={side} {...shared} side={side}>
              <Pressable
                testID={`plan-restore-${side}`}
                accessibilityRole="button"
                accessibilityLabel={`Put back the ${side} wall`}
                onPress={() => onRestore?.(side)}
                style={[styles.fill, styles.centre]}
              >
                {/* Its own ground, so the dotted line does not run through the words */}
                <View
                  style={{
                    minWidth: chip.width,
                    alignItems: 'center',
                    backgroundColor: colors.surface,
                    borderRadius: radius.sm,
                  }}
                >
                  <Text variant="caption" color="accentInk" maxFontSizeMultiplier={PLAN_TEXT_CAP}>
                    Put back
                  </Text>
                </View>
              </Pressable>
            </Area>
          )
        })}
        {children ? (
          <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.centre]}>
            {children}
          </View>
        ) : null}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  origin: { left: 0, top: 0 },
  clip: { overflow: 'hidden' },
  fill: { flex: 1 },
  stretch: { alignSelf: 'stretch' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  figures: { fontVariant: ['tabular-nums'], letterSpacing: 0 },
})
