import { useCallback, useEffect, useRef } from 'react'
import Animated, { useAnimatedStyle, useSharedValue, withSequence } from 'react-native-reanimated'
import { Cover } from '@/components/Cover'
import { BridgeMark, Button, Text } from '@/components/ui'
import { useLock, useSession } from '@/lib/app'
import { useMotion, useTheme } from '@/theme'

export default function LockScreen() {
  const { unlock } = useLock()
  const { profile } = useSession()
  const { size } = useTheme()
  const motion = useMotion()
  const prompted = useRef(false)
  const scale = useSharedValue(1)
  const pulse = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }))

  const ask = useCallback(() => {
    if (!motion.reduced) {
      const half = motion.duration.slow
      scale.set(withSequence(motion.timing(half)((1 + motion.bump) / 2), motion.timing(half)(1)))
    }
    void unlock()
  }, [motion, scale, unlock])

  useEffect(() => {
    if (prompted.current) return
    prompted.current = true
    ask()
  }, [ask])

  return (
    <Cover
      centre={
        <>
          <Animated.View collapsable={false} style={pulse}>
            <BridgeMark tone="white" width={size.emptyMark} />
          </Animated.View>
          <Text variant="title" color="heroInk">
            {profile?.display_name ?? ' '}
          </Text>
        </>
      }
    >
      <Button label="Unlock" variant="hero" onPress={ask} />
    </Cover>
  )
}
