// Burns the markup into a copy of the original, off screen and at full size.
import { ImageFormat, PaintStyle, Skia, StrokeCap, StrokeJoin } from '@shopify/react-native-skia'
import { HALO, strokePath } from './strokes'
import type { Stroke } from './types'

export async function flattenToJpeg(originalUri: string, strokes: Stroke[]) {
  const made: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void } | null>(thing: T, what: string): NonNullable<T> => {
    if (!thing) throw new Error(`Could not ${what}`)
    made.push(thing)
    return thing
  }
  try {
    const data = keep(await Skia.Data.fromURI(originalUri), 'read the photo')
    const image = keep(Skia.Image.MakeImageFromEncoded(data), 'open the photo')
    const width = image.width()
    const height = image.height()
    // A CPU surface: no screen, no GPU texture size limit.
    const surface = keep(Skia.Surface.Make(width, height), 'prepare the drawing')
    const canvas = surface.getCanvas()
    canvas.drawImage(image, 0, 0)

    const paint = keep(Skia.Paint(), 'prepare the pen')
    paint.setAntiAlias(true)
    paint.setStrokeCap(StrokeCap.Round)
    paint.setStrokeJoin(StrokeJoin.Round)

    const draw = (d: string, style: PaintStyle, colour: string, lineWidth: number) => {
      const path = keep(Skia.Path.MakeFromSVGString(d), 'draw the mark')
      paint.setStyle(style)
      paint.setColor(Skia.Color(colour))
      paint.setStrokeWidth(lineWidth)
      canvas.drawPath(path, paint)
    }

    for (const stroke of strokes) {
      const { d, fillHead } = strokePath(stroke, width)
      if (!d) continue
      const line = stroke.width * width
      draw(d, PaintStyle.Stroke, HALO.colour, line * HALO.scale)
      if (fillHead) draw(fillHead, PaintStyle.Stroke, HALO.colour, line * (HALO.scale - 1))
      draw(d, PaintStyle.Stroke, stroke.colour, line)
      if (fillHead) draw(fillHead, PaintStyle.Fill, stroke.colour, 0)
    }
    surface.flush()
    const snapshot = keep(surface.makeImageSnapshot(), 'finish the drawing')
    return { bytes: snapshot.encodeToBytes(ImageFormat.JPEG, 90), width, height }
  } finally {
    made.reverse().forEach((thing) => thing.dispose())
  }
}
