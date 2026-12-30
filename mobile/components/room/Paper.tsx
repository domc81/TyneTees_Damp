// Dot-grid drawing paper, shared by the plan and the wall elevation.
import { useId } from 'react'
import { Circle, Defs, LinearGradient, Pattern, Rect, Stop } from 'react-native-svg'
import { useTheme } from '@/theme'

const EDGE = { left: [1, 0, 0, 0], right: [0, 0, 1, 0], top: [0, 1, 0, 0], bottom: [0, 0, 0, 1] } as const

/** The pattern id for the dots, and the sheet of paper itself, fading out towards the edges. */
export function usePaper(width: number, height: number) {
  const { colors, space, size } = useTheme()
  const id = `paper${useId().replace(/:/g, '')}`
  const pitch = space.lg
  const fade = space.xxl
  const edges = {
    left: { x: 0, y: 0, width: fade, height },
    right: { x: width - fade, y: 0, width: fade, height },
    top: { x: 0, y: 0, width, height: fade },
    bottom: { x: 0, y: height - fade, width, height: fade },
  }
  const paper = (
    <>
      <Defs>
        <Pattern id={id} patternUnits="userSpaceOnUse" x={0} y={0} width={pitch} height={pitch}>
          <Circle cx={pitch / 2} cy={pitch / 2} r={size.border / 2} fill={colors.plan.dot} />
        </Pattern>
        {(Object.keys(EDGE) as (keyof typeof EDGE)[]).map((side) => {
          const [x1, y1, x2, y2] = EDGE[side]
          return (
            <LinearGradient key={side} id={`${id}${side}`} x1={x1} y1={y1} x2={x2} y2={y2}>
              <Stop offset="0" stopColor={colors.surface} stopOpacity={0} />
              <Stop offset="1" stopColor={colors.surface} />
            </LinearGradient>
          )
        })}
      </Defs>
      <Rect width={width} height={height} fill={`url(#${id})`} />
      {(Object.keys(edges) as (keyof typeof edges)[]).map((side) => (
        <Rect key={side} {...edges[side]} fill={`url(#${id}${side})`} />
      ))}
    </>
  )
  return { paper, dots: `url(#${id})` }
}
