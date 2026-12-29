import { Check } from 'lucide-react-native'
import { Pressable } from 'react-native'
import { haptics, Text } from '@/components/ui'
import { useTheme } from '@/theme'

/** A chip whose label wraps: for long descriptions. */
export function ChoiceChip({
  label,
  selected,
  onPress,
  testID,
}: {
  label: string
  selected: boolean
  onPress: () => void
  testID?: string
}) {
  const { colors, radius, space, size } = useTheme()
  return (
    <Pressable
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      onPress={() => {
        haptics.select()
        onPress()
      }}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        maxWidth: '100%',
        minHeight: size.targetSm,
        gap: space.sm,
        paddingHorizontal: space.lg,
        paddingVertical: space.sm,
        borderRadius: radius.lg,
        borderWidth: size.stroke,
        borderColor: selected ? colors.accent : 'transparent',
        backgroundColor: selected || pressed ? colors.accentSoft : colors.sunken,
      })}
    >
      {selected ? <Check size={size.icon.sm} color={colors.accentInk} /> : null}
      <Text variant="label" color={selected ? 'accentInk' : 'ink'} style={{ flexShrink: 1 }}>
        {label}
      </Text>
    </Pressable>
  )
}
