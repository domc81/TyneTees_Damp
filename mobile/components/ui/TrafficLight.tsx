import { Check, CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react-native'
import { useState } from 'react'
import { StyleSheet, useWindowDimensions, View } from 'react-native'
import { useTheme, type UrgencyKey } from '@/theme'
import { PressableScale } from './PressableScale'
import { Text } from './Text'

// Wording follows FINDING_URGENCY_OPTIONS in the web app's survey-wizard.types.ts
export const URGENCY_OPTIONS = [
  { value: 'red', label: 'Urgent', description: 'Significant issue requiring action', icon: OctagonAlert },
  { value: 'amber', label: 'Recommended', description: 'Issue noted / remedial works advisable', icon: TriangleAlert },
  { value: 'green', label: 'Advisory', description: 'No major issue / low risk / monitor', icon: CircleCheck },
] as const

// The width of the longest label, "Recommended", in multiples of its font size
const LONGEST_EM = 7.3

export type TrafficLightProps = {
  value?: UrgencyKey
  onChange: (value: UrgencyKey) => void
  testID?: string
}

export function TrafficLight({ value, onChange, testID = 'traffic-light' }: TrafficLightProps) {
  const { colors, radius, space, size, gap, type, fontScale } = useTheme()
  const window = useWindowDimensions()
  const [width, setWidth] = useState(0)
  // Side by side while the longest label fits, otherwise one under another at full size
  const label = type.caption.fontSize! * Math.min(window.fontScale, fontScale.caption)
  const each = (width - gap.row * 2) / 3 - space.xs * 2
  const stacked = width > 0 && each < label * LONGEST_EM
  const selected = URGENCY_OPTIONS.find((o) => o.value === value)
  return (
    <View style={{ gap: gap.row }}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Urgency"
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={[!stacked && styles.row, { gap: gap.row }]}
      >
        {URGENCY_OPTIONS.map(({ value: v, label: name, description, icon: Icon }) => {
          const on = v === value
          const swatch = colors.tone[v]
          return (
            <PressableScale
              key={v}
              testID={`${testID}-${v}`}
              accessibilityRole="radio"
              accessibilityLabel={name}
              accessibilityHint={description}
              accessibilityState={{ checked: on }}
              haptic="select"
              onPress={() => onChange(v)}
              style={(pressed) => [
                stacked ? styles.line : styles.segment,
                {
                  minHeight: stacked ? size.target : size.traffic,
                  gap: stacked ? space.md : space.xs,
                  paddingHorizontal: stacked ? space.lg : space.xxs,
                  paddingVertical: stacked ? space.sm : space.md,
                  borderRadius: radius.lg,
                  borderWidth: on ? size.stroke : size.hairline,
                  borderColor: on ? swatch.solid : colors.border,
                  backgroundColor: on ? swatch.soft : pressed ? colors.sunken : colors.surface,
                },
              ]}
            >
              {on ? (
                <View testID={`${testID}-${v}-tick`} style={[styles.tick, stacked ? { right: space.lg } : { top: space.xs, right: space.xs }]}>
                  <Check size={size.icon.xs} color={swatch.ink} strokeWidth={3} />
                </View>
              ) : null}
              <Icon size={size.icon.lg} color={swatch.solid} strokeWidth={on ? 2.5 : 2} />
              <Text
                variant="caption"
                color={on ? v : 'ink'}
                numberOfLines={1}
              >
                {name}
              </Text>
            </PressableScale>
          )
        })}
      </View>
      {selected ? (
        <Text variant="caption" color="inkMuted">
          {selected.description}
        </Text>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  segment: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  line: { flexDirection: 'row', alignItems: 'center' },
  tick: { position: 'absolute' },
})
