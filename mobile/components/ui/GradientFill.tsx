import { useId, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg'

export type GradientStop = { offset: number; color: string; opacity?: number }

export type GradientFillProps = {
  /** Where the gradient ends, from the top left: across, down or diagonal */
  to: 'right' | 'bottom' | 'corner'
  stops: GradientStop[]
}

/**
 * A gradient covering its parent. Android keeps a percent-sized Svg at the size it was first
 * drawn, so the box is measured and the Svg given numbers.
 */
export function GradientFill({ to, stops }: GradientFillProps) {
  const id = `fill${useId().replace(/:/g, '')}`
  const [box, setBox] = useState<{ width: number; height: number }>()
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const width = Math.ceil(e.nativeEvent.layout.width)
        const height = Math.ceil(e.nativeEvent.layout.height)
        if (width !== box?.width || height !== box?.height) setBox({ width, height })
      }}
    >
      {box ? (
        <Svg width={box.width} height={box.height}>
          <Defs>
            <LinearGradient id={id} x1="0" y1="0" x2={to === 'bottom' ? '0' : '1'} y2={to === 'right' ? '0' : '1'}>
              {stops.map((s) => (
                <Stop key={s.offset} offset={s.offset} stopColor={s.color} stopOpacity={s.opacity ?? 1} />
              ))}
            </LinearGradient>
          </Defs>
          <Rect width={box.width} height={box.height} fill={`url(#${id})`} />
        </Svg>
      ) : null}
    </View>
  )
}
