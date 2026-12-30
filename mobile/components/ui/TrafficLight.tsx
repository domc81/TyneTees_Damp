import { CircleCheck, OctagonAlert, TriangleAlert } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { useTheme, type UrgencyKey } from '@/theme'
import { PressableScale } from './PressableScale'
import { Text } from './Text'

// Wording follows FINDING_URGENCY_OPTIONS in the web app's survey-wizard.types.ts
export const URGENCY_OPTIONS = [
  { value: 'red', label: 'Urgent', description: 'Significant issue requiring action', icon: OctagonAlert },
  { value: 'amber', label: 'Recommended', description: 'Issue noted / remedial works advisable', icon: TriangleAlert },
  { value: 'green', label: 'Advisory', description: 'No major issue / low risk / monitor', icon: CircleCheck },
] as const

export type TrafficLightProps = {
  value?: UrgencyKey
  onChange: (value: UrgencyKey) => void
  testID?: string
}

export function TrafficLight({ value, onChange, testID = 'traffic-light' }: TrafficLightProps) {
  const { colors, radius, space, size, gap } = useTheme()
  const selected = URGENCY_OPTIONS.find((o) => o.value === value)
  return (
    <View style={{ gap: gap.row }}>
      <View accessibilityRole="radiogroup" accessibilityLabel="Urgency" style={[styles.row, { gap: gap.row }]}>
        {URGENCY_OPTIONS.map(({ value: v, label, description, icon: Icon }) => {
          const on = v === value
          const swatch = colors.tone[v]
          return (
            <PressableScale
              key={v}
              testID={`${testID}-${v}`}
              accessibilityRole="radio"
              accessibilityLabel={label}
              accessibilityHint={description}
              accessibilityState={{ checked: on }}
              haptic="select"
              onPress={() => onChange(v)}
              style={(pressed) => [
                styles.segment,
                {
                  minHeight: size.traffic,
                  gap: space.xs,
                  paddingHorizontal: space.xs,
                  paddingVertical: space.md,
                  borderRadius: radius.lg,
                  borderWidth: on ? size.border : size.hairline,
                  borderColor: on ? swatch.solid : colors.border,
                  backgroundColor: on ? swatch.soft : pressed ? colors.sunken : colors.surface,
                },
              ]}
            >
              {on ? (
                <View
                  style={[
                    styles.dot,
                    {
                      top: space.xs,
                      width: size.dot,
                      height: size.dot,
                      borderRadius: radius.pill,
                      backgroundColor: swatch.solid,
                    },
                  ]}
                />
              ) : null}
              <Icon size={size.icon.lg} color={swatch.solid} strokeWidth={on ? 2.5 : 2} />
              <Text variant="label" color={on ? v : 'ink'} numberOfLines={1} adjustsFontSizeToFit>
                {label}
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
  dot: { position: 'absolute' },
})
