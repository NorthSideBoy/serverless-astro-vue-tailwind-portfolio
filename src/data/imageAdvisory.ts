import { isImageFit } from './imageFit'
import { normalizeImageZoom } from './imageFocus'

/**
 * Approximate source-pixel width actually visible inside a frame. Cover crops
 * to the frame aspect; the other fit modes keep the full image width.
 */
export function availableImageWidth(options: {
  width: number
  height: number
  frameAspect?: number | null
  fit?: unknown
  zoom?: unknown
}): number {
  const fit = isImageFit(options.fit) ? options.fit : 'cover'
  const usedWidth = options.frameAspect && fit === 'cover'
    ? Math.min(options.width, options.height * options.frameAspect)
    : options.width
  return usedWidth / normalizeImageZoom(options.zoom)
}
