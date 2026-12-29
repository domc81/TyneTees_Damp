// Drawing over a photo. Strokes are fractions of the image width (see lib/types).
import { Image } from 'expo-image'
import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, { useAnimatedProps, useSharedValue } from 'react-native-reanimated'
import Svg, { Path } from 'react-native-svg'
import { scheduleOnRN } from 'react-native-worklets'
import { HALO, strokePath } from '@/lib/strokes'
import type { Stroke } from '@/lib/types'

export const STROKE_WIDTH = 0.008

const AnimatedPath = Animated.createAnimatedComponent(Path)

/** Preview of the stroke under the finger, on the UI thread. `p` is x0, y0, x1, y1... */
function liveD(tool: Stroke['tool'], p: number[], head: number) {
  'worklet'
  if (p.length < 4) return ''
  const [x0, y0] = p
  const x1 = p[p.length - 2]
  const y1 = p[p.length - 1]
  if (tool === 'circle') {
    const rx = Math.abs(x1 - x0) / 2
    const ry = Math.abs(y1 - y0) / 2
    const cy = (y0 + y1) / 2
    const left = (x0 + x1) / 2 - rx
    return `M ${left} ${cy} A ${rx} ${ry} 0 1 0 ${left + rx * 2} ${cy} A ${rx} ${ry} 0 1 0 ${left} ${cy}`
  }
  if (tool === 'arrow') {
    const length = Math.hypot(x1 - x0, y1 - y0)
    if (!length) return ''
    const h = Math.min(head, length * 0.6)
    const ux = (x1 - x0) / length
    const uy = (y1 - y0) / length
    const bx = x1 - ux * h
    const by = y1 - uy * h
    const w = h * 0.55
    return `M ${x0} ${y0} L ${x1} ${y1} M ${bx - uy * w} ${by + ux * w} L ${x1} ${y1} L ${bx + uy * w} ${by - ux * w}`
  }
  let d = `M ${x0} ${y0}`
  for (let i = 2; i < p.length; i += 2) d += ` L ${p[i]} ${p[i + 1]}`
  return d
}

/** The largest rectangle of this shape inside the space, so the photo is never cropped. */
export function fitRect(space: { width: number; height: number }, aspect: number) {
  const width = Math.min(space.width, space.height * aspect)
  return { width, height: width / aspect }
}

type Props = {
  uri: string
  aspect: number
  strokes: Stroke[]
  /** Set while drawing is allowed */
  draw?: { tool: Stroke['tool']; colour: string; onStroke: (stroke: Stroke) => void }
  onLoadSize?: (width: number, height: number) => void
}

export function Markup({ uri, aspect, strokes, draw, onLoadSize }: Props) {
  const [space, setSpace] = useState({ width: 0, height: 0 })
  const box = fitRect(space, aspect)
  const points = useSharedValue<number[]>([])
  const line = STROKE_WIDTH * box.width
  const tool = draw?.tool ?? 'pen'

  // The preview stays until the finished stroke has been drawn, so it never blinks
  useEffect(() => points.set([]), [strokes, points])

  const finish = (flat: number[]) => {
    if (!draw || !box.width) return points.set([])
    const all = []
    for (let i = 0; i < flat.length; i += 2) all.push({ x: flat[i] / box.width, y: flat[i + 1] / box.width })
    const first = all[0]
    // A tap is not a drawing
    if (!all.some((p) => Math.hypot(p.x - first.x, p.y - first.y) > STROKE_WIDTH)) return points.set([])
    draw.onStroke({
      tool: draw.tool,
      colour: draw.colour,
      width: STROKE_WIDTH,
      points: draw.tool === 'pen' ? all : [first, all[all.length - 1]],
    })
  }

  const clamp = (v: number, max: number) => {
    'worklet'
    return Math.round(Math.min(max, Math.max(0, v)) * 10) / 10
  }
  const pan = Gesture.Pan()
    .enabled(!!draw)
    .minDistance(0)
    .maxPointers(1)
    .onBegin((e) => {
      points.set([clamp(e.x, box.width), clamp(e.y, box.height)])
    })
    .onUpdate((e) => {
      points.set([...points.get(), clamp(e.x, box.width), clamp(e.y, box.height)])
    })
    .onFinalize(() => {
      scheduleOnRN(finish, points.get())
    })

  const live = useAnimatedProps(() => ({ d: liveD(tool, points.get(), line * 4) }))
  const common = { fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const

  return (
    <View
      style={styles.fill}
      onLayout={(e) => setSpace({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })}
    >
      <GestureDetector gesture={pan}>
        <View testID="markup-surface" collapsable={false} style={box}>
          <Image
            source={{ uri }}
            contentFit="fill"
            accessibilityLabel="Photo"
            style={StyleSheet.absoluteFill}
            onLoad={(e) => onLoadSize?.(e.source.width, e.source.height)}
          />
          <Svg width={box.width} height={box.height} style={StyleSheet.absoluteFill}>
            {strokes.map((stroke, i) => {
              const { d, fillHead } = strokePath(stroke, box.width)
              const width = stroke.width * box.width
              return [HALO, null].map((halo) => {
                const colour = halo ? halo.colour : stroke.colour
                const w = halo ? width * halo.scale : width
                return [
                  <Path key={`${i}-${!!halo}`} {...common} d={d} stroke={colour} strokeWidth={w} />,
                  fillHead ? (
                    <Path
                      key={`${i}-${!!halo}-head`}
                      d={fillHead}
                      fill={colour}
                      stroke={colour}
                      strokeWidth={w - width}
                      strokeLinejoin="round"
                    />
                  ) : null,
                ]
              })
            })}
            {draw ? (
              <>
                <AnimatedPath {...common} animatedProps={live} stroke={HALO.colour} strokeWidth={line * HALO.scale} />
                <AnimatedPath {...common} animatedProps={live} stroke={draw.colour} strokeWidth={line} />
              </>
            ) : null}
          </Svg>
        </View>
      </GestureDetector>
    </View>
  )
}

const styles = StyleSheet.create({ fill: { flex: 1, alignItems: 'center', justifyContent: 'center' } })
