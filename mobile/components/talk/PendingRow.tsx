import { ChevronRight, Sparkles } from 'lucide-react-native'
import { StyleSheet } from 'react-native'
import { PressableScale, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import { useTalkScreen } from './Talk'

export const suggestions = (count: number) => `${count} ${count === 1 ? 'suggestion' : 'suggestions'} to check`

/** Suggestions left for later, at the top of their screen. */
export function PendingRow() {
  const { proposals, openSheet } = useTalkScreen()
  const { colors, radius, space, size } = useTheme()
  if (!proposals.length) return null
  return (
    <PressableScale
      testID="pending-suggestions"
      accessibilityRole="button"
      accessibilityLabel={suggestions(proposals.length)}
      haptic="tap"
      onPress={openSheet}
      style={[
        styles.row,
        {
          minHeight: size.targetSm,
          gap: space.md,
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          borderRadius: radius.lg,
          backgroundColor: colors.accentSoft,
        },
      ]}
    >
      <Sparkles size={size.icon.md} color={colors.accentInk} />
      <Text variant="bodyStrong" color="accentInk" style={styles.grow}>
        {suggestions(proposals.length)}
      </Text>
      <ChevronRight size={size.icon.chevron} color={colors.accentInk} />
    </PressableScale>
  )
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', alignItems: 'center' }, grow: { flex: 1 } })
