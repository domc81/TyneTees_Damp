import { CalendarCheck, CloudOff, Search, TriangleAlert, type LucideIcon } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { useTheme } from '@/theme'
import { BridgeMark } from './BridgeMark'
import { Button } from './Button'
import { Text } from './Text'

export type EmptyVariant = 'clear' | 'search' | 'offline' | 'error'

export type EmptyStateProps = {
  variant: EmptyVariant
  title: string
  message?: string
  action?: { label: string; onPress: () => void }
  /** Replaces the variant's icon */
  icon?: LucideIcon
  /** The bridge on a horizon in place of the icon tile */
  bridge?: boolean
  testID?: string
}

const ICONS: Record<EmptyVariant, LucideIcon> = {
  clear: CalendarCheck,
  search: Search,
  offline: CloudOff,
  error: TriangleAlert,
}

export function EmptyState({ variant, title, message, action, icon, bridge, testID }: EmptyStateProps) {
  const { colors, radius, space, size, elevation, gap } = useTheme()
  const Icon = icon ?? ICONS[variant]
  const error = variant === 'error'
  return (
    <View
      testID={testID}
      // The extra space below lifts the group above the true centre
      style={[styles.wrap, { gap: space.xl, paddingTop: space.xxxl, paddingBottom: space.xxxl + space.huge * 2 }]}
    >
      <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {bridge ? (
          <View style={styles.wrap}>
            <BridgeMark width={size.emptyMark} tone="muted" />
            <View style={{ width: size.emptyMark * 2, height: size.hairline, backgroundColor: colors.track }} />
          </View>
        ) : (
          <View
            collapsable={false}
            style={[
              styles.tile,
              {
                width: size.emptyTile,
                height: size.emptyTile,
                borderRadius: radius.hero,
                backgroundColor: colors.surface,
                ...elevation.floating,
              },
            ]}
          >
            <Icon size={size.tile} color={error ? colors.tone.amber.solid : colors.accent} strokeWidth={1.75} />
          </View>
        )}
      </View>
      <View style={[styles.wrap, { gap: space.sm, maxWidth: size.emptyText }]}>
        <Text variant="heading" accessibilityRole="header" style={styles.center}>
          {title}
        </Text>
        {message ? (
          <Text color="inkMuted" style={styles.center}>
            {message}
          </Text>
        ) : null}
      </View>
      {action ? (
        <View style={{ paddingTop: gap.row }}>
          <Button label={action.label} onPress={action.onPress} variant={error ? 'primary' : 'secondary'} />
        </View>
      ) : null}
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', flexGrow: 1, justifyContent: 'center' },
  tile: { alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
})
