// One of the four issues as a tile whose icon fills with the issue's colour when on.
import type { ReactNode } from 'react'
import { StyleSheet, View, type AccessibilityRole, type AccessibilityState } from 'react-native'
import { ISSUE_META, PressableScale, Text } from '@/components/ui'
import { useTheme, type IssueKey } from '@/theme'

type Props = {
  issue: IssueKey
  on: boolean
  /** Icon beside the name, for the shorter tile in a sheet */
  row?: boolean
  onPress: () => void
  testID: string
  accessibilityRole: AccessibilityRole
  accessibilityLabel: string
  accessibilityState: AccessibilityState
  children?: ReactNode
}

export function IssueTile({ issue, on, row, onPress, children, ...a11y }: Props) {
  const { colors, radius, space, size } = useTheme()
  const { name, icon: Icon } = ISSUE_META[issue]
  const swatch = colors.tone[issue]
  return (
    <PressableScale
      {...a11y}
      kind="tile"
      haptic="select"
      onPress={onPress}
      style={(pressed) => [
        styles.tile,
        row && styles.row,
        {
          minHeight: row ? size.switchRow : size.key * 2,
          borderRadius: row ? radius.lg : radius.card,
          padding: row ? space.md : space.lg,
          gap: space.sm,
          borderWidth: size.border,
          borderColor: on ? swatch.solid : colors.border,
          backgroundColor: on ? swatch.soft : pressed ? colors.sunken : colors.surface,
        },
      ]}
    >
      <View
        collapsable={false}
        style={[
          styles.icon,
          {
            width: size.tile,
            height: size.tile,
            borderRadius: radius.tile,
            backgroundColor: on ? swatch.solid : colors.sunken,
          },
        ]}
      >
        <Icon size={size.icon.lg} color={on ? colors.onAccent : colors.inkMuted} />
      </View>
      <View style={[row && styles.grow, { gap: space.xxs }]}>
        <Text variant={row ? 'label' : 'bodyStrong'} color={on ? issue : 'ink'}>
          {name}
        </Text>
        {children}
      </View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  tile: { flexBasis: '46%', flexGrow: 1, alignItems: 'flex-start' },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
})
