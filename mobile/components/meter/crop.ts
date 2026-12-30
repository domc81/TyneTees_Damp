// Where the viewfinder sits, and which pixels of the photograph are inside it.

export type Size = { width: number; height: number }
export type Rect = Size & { x: number; y: number }

/** Spare picture kept round the brackets, as a share of the frame, on every side. */
const MARGIN = 0.25
export const LONGEST_SIDE = 1024

/** Twice as wide as it is tall, a little above the middle of the preview. */
export function frameIn(view: Size, design: Size, gutter: number): Rect {
  const width = Math.max(0, Math.min(design.width, view.width - gutter * 2, view.height * 0.7))
  const height = width * (design.height / design.width)
  return { x: (view.width - width) / 2, y: view.height * 0.4 - height / 2, width, height }
}

/**
 * The preview shows the photograph scaled to cover the view, so the edges that
 * overhang are not seen. Maps the frame from view points to image pixels.
 */
export function cropRect(view: Size, frame: Rect, image: Size): Rect {
  const scale = Math.max(view.width / image.width, view.height / image.height)
  const left = (view.width - image.width * scale) / 2
  const top = (view.height - image.height * scale) / 2
  const x0 = Math.floor((frame.x - frame.width * MARGIN - left) / scale)
  const y0 = Math.floor((frame.y - frame.height * MARGIN - top) / scale)
  const x1 = Math.ceil((frame.x + frame.width * (1 + MARGIN) - left) / scale)
  const y1 = Math.ceil((frame.y + frame.height * (1 + MARGIN) - top) / scale)
  const x = Math.min(Math.max(0, x0), image.width - 1)
  const y = Math.min(Math.max(0, y0), image.height - 1)
  return {
    x,
    y,
    width: Math.max(1, Math.min(image.width, x1) - x),
    height: Math.max(1, Math.min(image.height, y1) - y),
  }
}

/** The resize that brings the long side down to the limit, or nothing if it is within it. */
export function fitWithin({ width, height }: Size): { width: number } | { height: number } | undefined {
  if (Math.max(width, height) <= LONGEST_SIDE) return undefined
  return width >= height ? { width: LONGEST_SIDE } : { height: LONGEST_SIDE }
}
