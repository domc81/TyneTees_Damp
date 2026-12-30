import type { LucideIcon } from 'lucide-react-native'
import { StyleSheet, View } from 'react-native'
import { useTheme, type Tone } from '@/theme'
import { Text } from './Text'

export type StatusChipProps = {
  label: string
  icon: LucideIcon
  tone?: Tone | 'accent' | 'neutral'
  testID?: string
}

export function StatusChip({ label, icon: Icon, tone = 'neutral', testID }: StatusChipProps) {
  const { colors, radius, space, size } = useTheme()
  const skin =
    tone === 'neutral'
      ? { soft: colors.sunken, solid: colors.inkMuted, ink: colors.inkMuted }
      : tone === 'accent'
        ? { soft: colors.accentSoft, solid: colors.accentInk, ink: colors.accentInk }
        : colors.tone[tone]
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
          backgroundColor: skin.soft,
        },
      ]}
    >
      <Icon size={size.icon.xs} color={skin.solid} />
      <Text variant="caption" style={[styles.label, { color: skin.ink }]}>
        {label}
      </Text>
    </View>
  )
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', maxWidth: '100%' },
  label: { flexShrink: 1 },
})
