// Pure path maths shared by the on-screen drawing and the flattened file.
import type { Stroke } from './types'

/** Ink laid under every stroke so it reads on any wall; `scale` multiplies the stroke width. */
export const HALO = { colour: 'rgba(0,0,0,0.55)', scale: 1.8 }

const n = (v: number) => Math.round(v * 100) / 100

/** SVG path data at a drawing width in pixels. Line width is `stroke.width * width`. */
export function strokePath(stroke: Stroke, width: number): { d: string; fillHead?: string } {
  const points = stroke.points.map((p) => ({ x: p.x * width, y: p.y * width }))
  if (!points.length) return { d: '' }
  const first = points[0]
  const last = points[points.length - 1]
  const at = (p: { x: number; y: number }) => `${n(p.x)} ${n(p.y)}`

  if (stroke.tool === 'circle') {
    const cx = (first.x + last.x) / 2
    const cy = (first.y + last.y) / 2
    const rx = n(Math.abs(last.x - first.x) / 2)
    const ry = n(Math.abs(last.y - first.y) / 2)
    const left = at({ x: cx - rx, y: cy })
    const right = at({ x: cx + rx, y: cy })
    return { d: `M ${left} A ${rx} ${ry} 0 1 0 ${right} A ${rx} ${ry} 0 1 0 ${left} Z` }
  }

  if (stroke.tool === 'arrow') {
    const length = Math.hypot(last.x - first.x, last.y - first.y)
    if (!length) return { d: '' }
    const head = Math.min(stroke.width * width * 4, length * 0.6)
    const ux = (last.x - first.x) / length
    const uy = (last.y - first.y) / length
    const base = { x: last.x - ux * head, y: last.y - uy * head }
    const side = (sign: number) => at({ x: base.x - uy * head * 0.55 * sign, y: base.y + ux * head * 0.55 * sign })
    return { d: `M ${at(first)} L ${at(base)}`, fillHead: `M ${at(last)} L ${side(1)} L ${side(-1)} Z` }
  }

  // Pen: curves through the midpoints, so finger jitter does not show as corners.
  if (points.length < 3) return { d: `M ${at(first)} L ${at(last)}` }
  let d = `M ${at(first)}`
  for (let i = 1; i < points.length - 1; i++) {
    const mid = { x: (points[i].x + points[i + 1].x) / 2, y: (points[i].y + points[i + 1].y) / 2 }
    d += ` Q ${at(points[i])} ${at(mid)}`
  }
  return { d: `${d} L ${at(last)}` }
}
