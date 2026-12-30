import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { MeterCamera } from '@/components/meter/MeterCamera'
import { haptics, NumberPad, Numeral, Text } from '@/components/ui'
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
  /** The survey's id: offers to photograph the display instead of typing */
  meter?: string
  testID?: string
}

export function NumberField(props: NumberFieldProps) {
  const { label, unit, value, onChange, decimals = 2, min, max, placeholder = '–', signed, meter } = props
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
        style={{ gap: space.sm }}
      >
        {({ pressed }) => (
          <>
            <Text variant="label" color="inkMuted">
              {label}
            </Text>
            <View
              collapsable={false}
              style={{
                minHeight: size.target,
                justifyContent: 'center',
                borderRadius: radius.md,
                borderWidth: size.hairline,
                borderColor: pressed ? colors.accent : colors.border,
                paddingHorizontal: space.lg,
                paddingVertical: space.sm,
                backgroundColor: pressed ? colors.accentSoft : colors.surface,
              }}
            >
              <Numeral
                value={set ? formatNumber(value) : placeholder}
                unit={unit}
                color={set ? 'ink' : 'inkMuted'}
              />
            </View>
          </>
        )}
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
        onCommit={(v) => onChange(v)}
        camera={meter ? (actions) => <MeterCamera surveyId={meter} unit={unit} {...actions} /> : undefined}
        onClose={() => setOpen(false)}
        testID={`${testID}-pad`}
      />
    </>
  )
}
