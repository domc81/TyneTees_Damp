import { cropRect, fitWithin, type Rect, type Size } from './crop'

/** The part of the photograph inside the viewfinder, as a small JPEG. */
export async function cropPhoto(uri: string, view: Size, frame: Rect): Promise<string> {
  // Loaded on first use, like the camera
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ImageManipulator, SaveFormat } = require('expo-image-manipulator') as typeof import('expo-image-manipulator')
  const context = ImageManipulator.manipulate(uri)
  let image = null
  try {
    // Rendering first applies the camera's rotation, so the size is the one seen
    image = await context.renderAsync()
    const rect = cropRect(view, frame, image)
    context.crop({ originX: rect.x, originY: rect.y, width: rect.width, height: rect.height })
    const resize = fitWithin(rect)
    if (resize) context.resize(resize)
    image.release()
    image = null
    image = await context.renderAsync()
    return (await image.saveAsync({ compress: 0.8, format: SaveFormat.JPEG })).uri
  } finally {
    image?.release()
    context.release()
  }
}
