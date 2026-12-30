import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme'

export type StepDashesProps = {
  total: number
  /** Index of the stage on screen, from 0 */
  current: number
  done: boolean[]
  testID?: string
}

export function StepDashes({ total, current, done, testID = 'step-dashes' }: StepDashesProps) {
  const { colors, radius, space, size } = useTheme()
  return (
    <View
      testID={testID}
      accessible
      accessibilityRole="text"
      accessibilityLabel={`Step ${current + 1} of ${total}`}
      style={[styles.row, { gap: space.xs }]}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          collapsable={false}
          style={{
            ...size.dash,
            borderRadius: radius.xs / 3,
            backgroundColor: i === current ? colors.accent : done[i] ? colors.tone.green.solid : colors.track,
          }}
        />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row' } })
