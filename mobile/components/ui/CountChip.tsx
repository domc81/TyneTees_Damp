import { OctagonAlert } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme'
import { Text } from './Text'

export type CountChipProps = {
  label: string
  /** The stage failed the submit check: red, with an icon */
  alert?: boolean
  testID?: string
}

export function CountChip({ label, alert = false, testID }: CountChipProps) {
  const { colors, radius, space, size } = useTheme()
  return (
    <View
      testID={testID}
      collapsable={false}
      style={[
        styles.chip,
        {
          minHeight: size.status,
          gap: space.xs,
          paddingHorizontal: space.sm,
          paddingVertical: space.xxs,
          borderRadius: radius.xs,
          backgroundColor: alert ? colors.tone.red.soft : colors.sunken,
        },
      ]}
    >
      {alert ? <OctagonAlert size={size.icon.xs} color={colors.tone.red.ink} /> : null}
      <Text variant="caption" color={alert ? 'red' : 'inkMuted'}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({ chip: { flexDirection: 'row', alignItems: 'center' } })
