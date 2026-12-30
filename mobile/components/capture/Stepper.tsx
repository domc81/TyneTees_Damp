import { useEffect, useState } from 'react'
import { View } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue, withSequence } from 'react-native-reanimated'
import { StepCapsule, Text } from '@/components/ui'
import { useMotion, useTheme } from '@/theme'

export type StepperProps = {
  label: string
  value: number
  onChange: (value: number) => void
  min?: number
  max?: number
  testID?: string
}

export function Stepper({ label, value, onChange, min = 0, max = 99, testID = 'stepper' }: StepperProps) {
  const { space, size } = useTheme()
  const motion = useMotion()
  const [first] = useState(value)
  const [changed, setChanged] = useState(false)
  if (!changed && value !== first) setChanged(true)
  const scale = useSharedValue(1)
  useEffect(() => {
    if (!changed || motion.reduced) return
    scale.set(withSequence(motion.timing(motion.duration.flashIn)(motion.bump), motion.spring('snappy')(1)))
  }, [value, changed, motion, scale])
  const bump = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }))
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
      <Text style={{ flex: 1 }}>{label}</Text>
      <StepCapsule
        onPrev={() => onChange(value - 1)}
        onNext={() => onChange(value + 1)}
        prevDisabled={value <= min}
        nextDisabled={value >= max}
        prevLabel={`Fewer ${label}`}
        nextLabel={`More ${label}`}
        prevTestID={`${testID}-minus`}
        nextTestID={`${testID}-plus`}
      >
        <Animated.View collapsable={false} style={bump}>
          <Text
            variant="numeral"
            testID={`${testID}-value`}
            accessibilityLiveRegion="polite"
            style={{ minWidth: size.targetSm, textAlign: 'center' }}
          >
            {value}
          </Text>
        </Animated.View>
      </StepCapsule>
    </View>
  )
}
