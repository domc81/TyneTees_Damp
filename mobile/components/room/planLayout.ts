// Where the plan and its touch areas sit on the card. Pure.
import { planGeometry, type CaptureRoom, type WallSide } from '@core'
import { size, space } from '@/theme'

export const MARGIN = { x: size.key, y: size.targetSm + space.xs }
export const DEPTH = size.targetSm
export const MAX_DRAW_HEIGHT = size.illustration.width
/** A thin room is widened until the two side walls still have a full target between the corners. */
export const MIN_SIDE = size.targetSm * 2

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Touch area of a side. Horizontal walls stop short of the corners and vertical
 * walls start below them, so no two overlap; each reaches out to the card edge.
 */
export function sideBox(side: WallSide, cardWidth: number, w: number, h: number): Box {
  'worklet'
  const half = DEPTH / 2
  const x0 = (cardWidth - w) / 2
  const y0 = MARGIN.y
  if (side === 'front' || side === 'rear') {
    return {
      x: x0 + half,
      y: side === 'rear' ? 0 : y0 + h - half,
      width: w - DEPTH,
      height: MARGIN.y + half,
    }
  }
  return {
    x: side === 'left' ? 0 : x0 + w - half,
    y: y0 + half,
    width: x0 + half,
    height: h - DEPTH,
  }
}

export function layoutPlan(room: CaptureRoom, cardWidth: number) {
  return planGeometry(room, {
    width: cardWidth - MARGIN.x * 2,
    height: MAX_DRAW_HEIGHT,
    minSide: MIN_SIDE,
  })
}
