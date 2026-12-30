import { Check } from 'lucide-react-native'
import { useState } from 'react'
import { PopIn, PressableScale, Text, useChipSkin } from '@/components/ui'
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
  const { radius, space, size } = useTheme()
  const skin = useChipSkin(selected)
  const [touched, setTouched] = useState(false)
  return (
    <PressableScale
      testID={testID}
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked: selected }}
      haptic="select"
      onPress={() => {
        setTouched(true)
        onPress()
      }}
      style={(pressed) => [
        skin.box(pressed),
        {
          flexDirection: 'row',
          alignItems: 'center',
          maxWidth: '100%',
          minHeight: size.targetSm,
          gap: space.sm,
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          borderRadius: radius.lg,
        },
      ]}
    >
      {selected ? (
        <PopIn animate={touched}>
          <Check size={size.icon.sm} color={skin.fg} />
        </PopIn>
      ) : null}
      <Text variant="label" style={{ flexShrink: 1, color: skin.fg }}>
        {label}
      </Text>
    </PressableScale>
  )
}
