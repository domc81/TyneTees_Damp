// The wall seen face on: tap where the meter touched to record a reading.
import type { CaptureReading } from '@core'
import { useState } from 'react'
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native'
import Svg, { Line, Rect, Text as SvgText } from 'react-native-svg'
import { haptics, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import { formatNumber } from './model'

const STEP = 0.05
const DAMP_SCALE = 40 // % WME at which the dot is at full strength

export function snapHeight(fraction: number, height: number): number {
  const metres = Math.round(((1 - fraction) * height) / STEP) * STEP
  return Number(Math.min(height, Math.max(STEP, metres)).toFixed(2))
}

type Props = {
  height: number
  length: number
  readings: CaptureReading[]
  onPlace: (height_m: number) => void
  onEdit: (index: number) => void
}

export function Elevation({ height, length, readings, onPlace, onEdit }: Props) {
  const { colors, radius, space, size } = useTheme()
  const window = useWindowDimensions().width
  const [measured, setMeasured] = useState<number>()
  const card = measured ?? Math.min(window, size.contentMax) - space.xxl * 2
  const ruler = size.targetSm
  const width = card - ruler
  // To scale, within what stays usable on a phone
  const drawn = Math.min(size.illustration.width, Math.max(size.key * 2 + space.md, (width * height) / Math.max(length, 0.1)))
  const marks = Array.from({ length: Math.floor(height / 0.5) + 1 }, (_, i) => i * 0.5)
  const y = (metres: number) => drawn - (Math.min(metres, height) / height) * drawn
  // Imported readings have no height: they are listed by location instead
  const placed = readings.map((reading, index) => ({ reading, index })).filter((p) => p.reading.height_m > 0)

  return (
    <View onLayout={(e) => setMeasured(e.nativeEvent.layout.width || undefined)}>
      <View style={{ height: drawn, marginVertical: space.xxl }}>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width={card} height={drawn + space.md} style={styles.visible}>
            <Rect x={ruler} y={0} width={width} height={drawn} fill={colors.sunken} />
            {marks.map((m) => (
              <Line key={m} x1={ruler - space.sm} y1={y(m)} x2={card} y2={y(m)} stroke={colors.separator} />
            ))}
            {marks.map((m) => (
              <SvgText key={`t${m}`} x={0} y={y(m) + space.xs} fontSize={space.md} fill={colors.inkMuted}>
                {`${formatNumber(m)} m`}
              </SvgText>
            ))}
          </Svg>
        </View>
        <Pressable
          testID="elevation"
          accessibilityRole="button"
          accessibilityLabel={`Wall drawing, ${formatNumber(height)} metres high. Tap where the meter touched`}
          onPress={(e) => {
            haptics.tap()
            onPlace(snapHeight(e.nativeEvent.locationY / drawn, height))
          }}
          style={[styles.abs, { left: ruler, top: 0, width, height: drawn }]}
        />
        {placed.map(({ reading, index }, n) => {
          // Alternate sides so readings at close heights do not cover each other
          const x = ruler + width * [0.5, 0.25, 0.75][n % 3]
          return (
            <Pressable
              key={index}
              testID={`reading-dot-${index}`}
              accessibilityRole="button"
              accessibilityLabel={`${formatNumber(reading.value)} % WME at ${formatNumber(reading.height_m)} metres, change`}
              onPress={() => onEdit(index)}
              style={[
                styles.abs,
                styles.dot,
                {
                  left: x - size.targetSm / 2,
                  top: y(reading.height_m) - size.targetSm / 2,
                  width: size.targetSm + space.huge,
                  height: size.targetSm,
                  gap: space.xs,
                  paddingLeft: (size.targetSm - size.icon.md) / 2,
                },
              ]}
            >
              <View
                style={[
                  styles.ring,
                  {
                    width: size.icon.md,
                    height: size.icon.md,
                    borderRadius: radius.pill,
                    borderColor: colors.tone.damp.solid,
                    borderWidth: size.stroke,
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <View
                  style={[
                    StyleSheet.absoluteFill,
                    {
                      borderRadius: radius.pill,
                      backgroundColor: colors.tone.damp.solid,
                      opacity: Math.min(1, Math.max(0.1, reading.value / DAMP_SCALE)),
                    },
                  ]}
                />
              </View>
              <View style={{ backgroundColor: colors.surface, borderRadius: radius.sm, paddingHorizontal: space.xs }}>
                <Text variant="caption" maxFontSizeMultiplier={1.2}>
                  {formatNumber(reading.value)}%
                </Text>
              </View>
            </Pressable>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  visible: { overflow: 'visible' },
  dot: { flexDirection: 'row', alignItems: 'center' },
  ring: { overflow: 'hidden' },
})
