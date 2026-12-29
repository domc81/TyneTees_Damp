import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { haptics, NumberPad, Text } from '@/components/ui'
import { useTheme } from '@/theme'
import { formatNumber } from './format'

export type NumberFieldProps = {
  label: string
  unit: string
  value?: number
  onChange: (value: number | undefined) => void
  decimals?: number
  min?: number
  max?: number
  placeholder?: string
  signed?: boolean
  testID?: string
}

export function NumberField(props: NumberFieldProps) {
  const { label, unit, value, onChange, decimals = 2, min, max, placeholder = '–', signed } = props
  const testID = props.testID ?? 'numberfield'
  const { colors, radius, space, size } = useTheme()
  const [open, setOpen] = useState(false)
  const set = value !== undefined && Number.isFinite(value)
  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${set ? `${formatNumber(value)} ${unit}` : 'not recorded'}`}
        onPress={() => {
          haptics.tap()
          setOpen(true)
        }}
        style={({ pressed }) => ({
          minHeight: size.key,
          borderRadius: radius.lg,
          paddingHorizontal: space.lg,
          paddingVertical: space.sm,
          backgroundColor: pressed ? colors.accentSoft : colors.sunken,
        })}
      >
        <Text variant="caption" color="inkMuted">
          {label}
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: space.xs }}>
          <Text variant="numeral" color={set ? 'ink' : 'inkMuted'}>
            {set ? formatNumber(value) : placeholder}
          </Text>
          <Text variant="label" color="inkMuted">
            {unit}
          </Text>
        </View>
      </Pressable>
      <NumberPad
        visible={open}
        title={label}
        unit={unit}
        value={value}
        decimals={decimals}
        min={min}
        max={max}
        signed={signed}
        onCommit={onChange}
        onClose={() => setOpen(false)}
        testID={`${testID}-pad`}
      />
    </>
  )
}
