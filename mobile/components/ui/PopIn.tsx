import { useEffect, type ReactNode } from 'react'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useMotion } from '@/theme'

/** A tick or icon arriving after a tap. With `animate` off it is simply there. */
export function PopIn({ animate, children }: { animate: boolean; children: ReactNode }) {
  const motion = useMotion()
  const scale = useSharedValue(animate && !motion.reduced ? motion.scale.iconIn : 1)
  const opacity = useSharedValue(animate ? 0 : 1)
  useEffect(() => {
    scale.set(motion.spring('snappy')(1))
    opacity.set(motion.fade(1))
  }, [motion, scale, opacity])
  const style = useAnimatedStyle(() => ({ opacity: opacity.get(), transform: [{ scale: scale.get() }] }))
  return (
    <Animated.View collapsable={false} style={style}>
      {children}
    </Animated.View>
  )
}
