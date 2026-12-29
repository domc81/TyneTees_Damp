import { StyleSheet, View } from 'react-native'
import Svg, { Circle, G, Line, Path } from 'react-native-svg'
import { useTheme } from '@/theme'
import { Button } from './Button'
import { Text } from './Text'

export type EmptyVariant = 'clear' | 'search' | 'offline' | 'error'

export type EmptyStateProps = {
  variant: EmptyVariant
  title: string
  message?: string
  action?: { label: string; onPress: () => void }
  testID?: string
}

// Line drawings on a 220x132 canvas: a parabolic arch, hangers and the deck
const DECK = 108
const HANGERS = [44, 66, 88, 110, 132, 154, 176].map((x) => {
  const t = (x - 22) / 176
  return { x, y: DECK - 4 * t * (1 - t) * 64 }
})

function Illustration({ variant }: { variant: EmptyVariant }) {
  const { colors, size } = useTheme()
  const { width, height } = size.illustration
  const line = { stroke: colors.inkMuted, strokeWidth: size.stroke, strokeLinecap: 'round', fill: 'none' } as const
  const accent = { ...line, stroke: colors.accent, strokeWidth: size.stroke + 1, strokeLinejoin: 'round' } as const
  return (
    <Svg width={width} height={height} viewBox="0 0 220 132">
      <Path d={`M22 ${DECK}Q110 ${DECK - 128} 198 ${DECK}`} {...line} />
      {HANGERS.map(({ x, y }) => (
        <Line key={x} x1={x} y1={y} x2={x} y2={DECK} {...line} opacity={0.55} />
      ))}
      {/* Offline: the deck has a gap, the connection is down */}
      <Path d={variant === 'offline' ? `M8 ${DECK}H92M128 ${DECK}H212` : `M8 ${DECK}H212`} {...line} />
      <Path d="M30 120q8 -4 16 0t16 0M150 122q8 -4 16 0t16 0" {...line} opacity={0.45} />
      {variant === 'clear' ? (
        <G {...accent}>
          <Circle cx={182} cy={30} r={11} />
          <Path d="M182 9v4M182 47v4M161 30h4M199 30h4M167 15l3 3M194 42l3 3M197 15l-3 3M170 42l-3 3" />
        </G>
      ) : null}
      {variant === 'search' ? (
        <G {...accent}>
          <Circle cx={142} cy={62} r={24} fill={colors.ground} />
          <Path d="M160 80l20 20" />
        </G>
      ) : null}
      {variant === 'offline' ? (
        <G {...accent}>
          <Path d="M98 30a10 10 0 0 1 2-20 14 14 0 0 1 26 2 9 9 0 0 1-1 18z" fill={colors.ground} />
          <Path d="M94 6l34 30" />
        </G>
      ) : null}
      {variant === 'error' ? (
        <G {...accent}>
          <Path d="M110 40l30 52H80z" fill={colors.ground} />
          <Path d="M110 58v14M110 82v1" />
        </G>
      ) : null}
    </Svg>
  )
}

export function EmptyState({ variant, title, message, action, testID }: EmptyStateProps) {
  const { space, gap } = useTheme()
  return (
    <View testID={testID} style={[styles.wrap, { gap: gap.group, paddingVertical: space.xxl }]}>
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Illustration variant={variant} />
      </View>
      <View style={{ gap: space.sm }}>
        <Text variant="heading" accessibilityRole="header" style={styles.center}>
          {title}
        </Text>
        {message ? (
          <Text color="inkMuted" style={styles.center}>
            {message}
          </Text>
        ) : null}
      </View>
      {action ? <Button label={action.label} onPress={action.onPress} variant="secondary" /> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center' },
  center: { textAlign: 'center' },
})
