import { useState, type ReactNode } from 'react'
import type { StyleProp, ViewStyle } from 'react-native'
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated'
import { useMotion } from '@/theme'

const STAGGERED = 6

export type RiseProps = {
  index: number
  children: ReactNode
  style?: StyleProp<ViewStyle>
  /** The parent's row gap, taken back while the child draws nothing (a closed sheet, say) */
  collapseGap?: number
}

/** Screen entrance for a direct child of the scroll body: give each its position. */
export function Rise({ index, children, style, collapseGap }: RiseProps) {
  const { reduced, duration, rise } = useMotion()
  const [empty, setEmpty] = useState(false)
  const entering =
    index >= STAGGERED
      ? undefined
      : reduced
        ? FadeIn.duration(duration.fast)
        : FadeInDown.delay(index * duration.stagger)
            .duration(duration.enter)
            .withInitialValues({ transform: [{ translateY: rise }] })
  return (
    <Animated.View
      collapsable={false}
      entering={entering}
      onLayout={collapseGap ? (e) => setEmpty(e.nativeEvent.layout.height === 0) : undefined}
      style={[style, empty && collapseGap ? { marginTop: -collapseGap } : null]}
    >
      {children}
    </Animated.View>
  )
}
