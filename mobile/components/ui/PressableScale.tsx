import { useState, type ReactNode, type Ref } from 'react'
import { Pressable, type PressableProps, type StyleProp, type View, type ViewStyle } from 'react-native'
import Animated, { useAnimatedStyle, useSharedValue } from 'react-native-reanimated'
import { useMotion } from '@/theme'
import { haptics, type HapticName } from './haptics'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)

export type PressableScaleProps = Omit<PressableProps, 'style' | 'children'> & {
  children?: ReactNode | ((pressed: boolean) => ReactNode)
  /** A function receives the pressed state, for the pressed colour. */
  style?: StyleProp<ViewStyle> | ((pressed: boolean) => StyleProp<ViewStyle>)
  /** How far it gives: `none` leaves only the colour change, for rows and keys. */
  kind?: 'press' | 'card' | 'tile' | 'none'
  haptic?: HapticName
  ref?: Ref<View>
}

export function PressableScale({
  children,
  style,
  kind = 'press',
  haptic,
  onPress,
  onPressIn,
  onPressOut,
  ...rest
}: PressableScaleProps) {
  const motion = useMotion()
  const [pressed, setPressed] = useState(false)
  const scale = useSharedValue(1)
  const animated = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }))
  const down = kind === 'none' || motion.reduced ? 1 : motion.scale[kind]

  return (
    <AnimatedPressable
      {...rest}
      collapsable={false}
      onPress={
        onPress &&
        ((e) => {
          if (haptic) haptics[haptic]()
          onPress(e)
        })
      }
      onPressIn={(e) => {
        setPressed(true)
        scale.set(motion.spring('press')(down))
        onPressIn?.(e)
      }}
      onPressOut={(e) => {
        setPressed(false)
        scale.set(motion.spring('snappy')(1))
        onPressOut?.(e)
      }}
      style={[typeof style === 'function' ? style(pressed) : style, animated]}
    >
      {typeof children === 'function' ? children(pressed) : children}
    </AnimatedPressable>
  )
}
