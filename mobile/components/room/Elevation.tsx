// The wall seen face on: tap where the meter touched to record a reading.
import type { CaptureReading } from '@core'
import { useState } from 'react'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import Svg, { Line, Rect } from 'react-native-svg'
import { haptics, Text } from '@/components/ui'
import { useTheme, type IssueKey } from '@/theme'
import { formatNumber } from './model'
import { usePaper } from './Paper'
import { PLAN_TEXT_CAP, READING } from './planLayout'

const STEP = 0.05
const MARK_STEPS = [0.5, 1, 2, 5]
const SLOTS = [0.5, 0.25, 0.75, 0.125, 0.875, 0.375, 0.625]

export function snapHeight(fraction: number, height: number): number {
  const metres = Math.round(((1 - fraction) * height) / STEP) * STEP
  return Number(Math.min(height, Math.max(STEP, metres)).toFixed(2))
}

type Props = {
  height: number
  length: number
  readings: CaptureReading[]
  /** Marks the wall's ends; no height of damage is recorded, so none is drawn */
  issue?: IssueKey
  onPlace: (height_m: number) => void
  onEdit: (index: number) => void
}

export function Elevation({ height, length, readings, issue, onPlace, onEdit }: Props) {
  const { colors, radius, space, size } = useTheme()
  const window = useWindowDimensions()
  const [measured, setMeasured] = useState<number>()
  const card = measured ?? Math.min(window.width, size.contentMax) - space.xl * 2
  const ruler = size.targetSm
  const width = card - ruler - space.md
  // To scale, within what stays usable on a phone
  const drawn = Math.min(
    size.illustration.width,
    Math.max(size.key * 2 + space.md, (width * height) / Math.max(length, 0.1))
  )
  // Room above and below so the end labels and dots are whole
  const pad = size.targetSm / 2
  const canvas = drawn + pad * 2
  const y = (metres: number) => pad + drawn - (Math.min(metres, height) / height) * drawn
  const step = MARK_STEPS.find((s) => (s / height) * drawn >= size.badge) ?? MARK_STEPS[MARK_STEPS.length - 1]
  const oneMetre = height > 1
  // The 1 m line is labelled with the rest of the scale, unless it would sit on the floor's label
  const marks = Array.from({ length: Math.floor(height / step) + 1 }, (_, i) => i * step)
  if (oneMetre && !marks.includes(1) && y(0) - y(1) >= size.badge) marks.push(1)
  const { paper } = usePaper(card, canvas)

  // Imported readings have no height: they are listed by location instead
  const highest = Math.max(0, ...readings.map((r) => r.value))
  const dots: { reading: CaptureReading; index: number; x: number; d: number }[] = []
  readings.forEach((reading, index) => {
    if (!(reading.height_m > 0)) return
    const d = reading.value === highest ? READING.top : READING.dot
    // The first place across the wall where this dot clears the ones already there
    const xs = SLOTS.map((slot) => ruler + width * slot)
    const clear = (x: number) =>
      dots.every((o) => Math.abs(o.x - x) >= size.targetSm || Math.abs(y(o.reading.height_m) - y(reading.height_m)) >= o.d)
    dots.push({ reading, index, d, x: xs.find(clear) ?? xs[dots.length % xs.length] })
  })

  return (
    <View
      onLayout={(e) => setMeasured(e.nativeEvent.layout.width || undefined)}
      style={{ borderRadius: radius.lg, overflow: 'hidden' }}
    >
      <View style={{ height: canvas }}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={card} height={canvas}>
            {paper}
            <Rect x={ruler} y={pad} width={width} height={drawn} fill={colors.sunken} />
            {issue
              ? [ruler, ruler + width - space.sm].map((x) => (
                  <Rect key={x} x={x} y={pad} width={space.sm} height={drawn} fill={colors.tone[issue].soft} />
                ))
              : null}
            {[ruler, ruler + width].map((x) => (
              <Line key={x} x1={x} y1={pad} x2={x} y2={pad + drawn} stroke={colors.plan.open} strokeWidth={size.hairline} />
            ))}
            <Line x1={ruler} y1={pad} x2={ruler + width} y2={pad} stroke={colors.plan.wall} strokeWidth={size.stroke} />
            {marks.map((m) => (
              <Line
                key={m}
                x1={ruler - space.sm}
                y1={y(m)}
                x2={ruler}
                y2={y(m)}
                stroke={colors.plan.open}
                strokeWidth={size.hairline}
              />
            ))}
            {oneMetre ? (
              <Line
                x1={ruler}
                y1={y(1)}
                x2={ruler + width}
                y2={y(1)}
                stroke={colors.plan.open}
                strokeWidth={size.hairline}
                strokeDasharray={`${space.sm} ${space.sm}`}
              />
            ) : null}
            <Line
              x1={ruler - space.sm}
              y1={pad + drawn}
              x2={ruler + width + space.sm}
              y2={pad + drawn}
              stroke={colors.plan.wall}
              strokeWidth={size.stroke + size.hairline}
            />
          </Svg>
          {marks.map((m) => (
            <Text
              key={m}
              variant="caption"
              color="inkMuted"
              maxFontSizeMultiplier={1.2}
              style={[styles.abs, { left: space.xxs, top: y(m) - space.md + space.xxs }]}
            >
              {`${formatNumber(m)} m`}
            </Text>
          ))}
        </View>
        <Pressable
          testID="elevation"
          accessibilityRole="button"
          accessibilityLabel={`Wall drawing, ${formatNumber(height)} metres high. Tap where the meter touched`}
          onPress={(e) => {
            haptics.tap()
            onPlace(snapHeight(e.nativeEvent.locationY / drawn, height))
          }}
          style={[styles.abs, { left: ruler, top: pad, width, height: drawn }]}
        />
        {dots.map(({ reading, index, x, d }) => (
          <Pressable
            key={index}
            testID={`reading-dot-${index}`}
            accessibilityRole="button"
            accessibilityLabel={`${formatNumber(reading.value)} % WME at ${formatNumber(reading.height_m)} metres, change`}
            onPress={() => onEdit(index)}
            style={[
              styles.abs,
              styles.centre,
              {
                left: x - size.targetSm / 2,
                top: y(reading.height_m) - size.targetSm / 2,
                width: size.targetSm,
                height: size.targetSm,
              },
            ]}
          >
            <View
              style={[
                styles.centre,
                {
                  minWidth: d,
                  minHeight: d,
                  paddingHorizontal: space.xs,
                  borderRadius: radius.pill,
                  borderColor: colors.inkMuted,
                  borderWidth: size.stroke,
                  backgroundColor: colors.surface,
                },
              ]}
            >
              <Text variant="overline" maxFontSizeMultiplier={PLAN_TEXT_CAP} style={styles.figures}>
                {formatNumber(reading.value)}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  centre: { alignItems: 'center', justifyContent: 'center' },
  figures: { fontVariant: ['tabular-nums'], letterSpacing: 0 },
})
