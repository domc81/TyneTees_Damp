// One of the four issues as a tile whose icon fills with the issue's colour when on.
import type { ReactNode } from 'react'
import { StyleSheet, View, useWindowDimensions, type AccessibilityRole, type AccessibilityState } from 'react-native'
import { ISSUE_META, PressableScale, Text } from '@/components/ui'
import { useTheme, type IssueKey } from '@/theme'

type Props = {
  issue: IssueKey
  on: boolean
  /** The shorter tile used in a sheet */
  compact?: boolean
  onPress: () => void
  testID: string
  accessibilityRole: AccessibilityRole
  accessibilityLabel: string
  accessibilityState: AccessibilityState
  children?: ReactNode
}

export function IssueTile({ issue, on, compact, onPress, children, ...a11y }: Props) {
  // Half a phone cannot hold "Condensation" in large text, so the tiles go one to a line
  const wide = useWindowDimensions().fontScale > 1.1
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
        wide && styles.wide,
        compact && !wide && styles.centred,
        {
          minHeight: compact || wide ? size.switchRow : size.key * 2,
          borderRadius: compact || wide ? radius.lg : radius.card,
          paddingVertical: compact || wide ? space.md : space.lg,
          paddingHorizontal: compact && !wide ? space.xs : space.md,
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
      <View style={[wide && styles.grow, { gap: space.xxs }]}>
        <Text variant={compact ? 'label' : 'bodyStrong'} color={on ? issue : 'ink'}>
          {name}
        </Text>
        {children}
      </View>
    </PressableScale>
  )
}

const styles = StyleSheet.create({
  tile: { flexBasis: '46%', flexGrow: 1, alignItems: 'flex-start' },
  wide: { flexBasis: '100%', flexDirection: 'row', alignItems: 'center' },
  centred: { alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  grow: { flex: 1 },
})
