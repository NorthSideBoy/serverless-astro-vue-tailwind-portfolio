/**
 * Non-destructive framing vocabulary shared by the CMS, schemas and public
 * site. `focus` keeps the chosen point of interest fixed while the frame
 * crops, and `zoom` scales the image around that same point. The stored file
 * is never rewritten.
 */

export const IMAGE_FOCUS_MIN = 0
export const IMAGE_FOCUS_MAX = 100
export const IMAGE_ZOOM_MIN = 1
export const IMAGE_ZOOM_MAX = 3
export const IMAGE_ZOOM_STEP = 0.05

export type ImageFocus = { x: number; y: number }

export const IMAGE_FOCUS_DEFAULT: Readonly<ImageFocus> = { x: 50, y: 50 }
export const IMAGE_ZOOM_DEFAULT = 1

export function clampFocusCoordinate(value: number): number {
  if (!Number.isFinite(value)) return 50
  return Math.round(Math.min(IMAGE_FOCUS_MAX, Math.max(IMAGE_FOCUS_MIN, value)))
}

export function clampImageZoom(value: number): number {
  if (!Number.isFinite(value)) return IMAGE_ZOOM_DEFAULT
  const clamped = Math.min(IMAGE_ZOOM_MAX, Math.max(IMAGE_ZOOM_MIN, value))
  return Math.round(clamped * 100) / 100
}

export function isImageFocus(value: unknown): value is ImageFocus {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const { x, y } = value as { x?: unknown; y?: unknown }
  return typeof x === 'number'
    && typeof y === 'number'
    && Number.isFinite(x)
    && Number.isFinite(y)
    && x >= IMAGE_FOCUS_MIN && x <= IMAGE_FOCUS_MAX
    && y >= IMAGE_FOCUS_MIN && y <= IMAGE_FOCUS_MAX
}

export function isImageZoom(value: unknown): value is number {
  return typeof value === 'number'
    && Number.isFinite(value)
    && value >= IMAGE_ZOOM_MIN
    && value <= IMAGE_ZOOM_MAX
}

export function normalizeImageFocus(value: unknown): ImageFocus {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return { ...IMAGE_FOCUS_DEFAULT }
  const { x, y } = value as { x?: unknown; y?: unknown }
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) {
    return { ...IMAGE_FOCUS_DEFAULT }
  }
  return { x: clampFocusCoordinate(x), y: clampFocusCoordinate(y) }
}

export function normalizeImageZoom(value: unknown): number {
  return isImageZoom(value) ? clampImageZoom(value) : IMAGE_ZOOM_DEFAULT
}

/** True when the stored focus differs from the neutral center point. */
export function hasCustomImageFocus(value: unknown): boolean {
  const focus = normalizeImageFocus(value)
  return focus.x !== IMAGE_FOCUS_DEFAULT.x || focus.y !== IMAGE_FOCUS_DEFAULT.y
}

/** True when the stored zoom is above the neutral scale. */
export function hasCustomImageZoom(value: unknown): boolean {
  return normalizeImageZoom(value) > IMAGE_ZOOM_DEFAULT
}

/**
 * CSS applied to the `<img>` inside a frame with `overflow: hidden`.
 * `object-position` chooses the visible part on a cover crop; the transform
 * origin matches that point so zooming keeps the subject in place.
 */
export function imageFocusStyle(focus?: unknown, zoom?: unknown): Record<string, string> {
  const resolvedFocus = normalizeImageFocus(focus)
  const resolvedZoom = normalizeImageZoom(zoom)
  const style: Record<string, string> = {}
  if (hasCustomImageFocus(resolvedFocus)) {
    style.objectPosition = `${resolvedFocus.x}% ${resolvedFocus.y}%`
  }
  if (resolvedZoom > IMAGE_ZOOM_DEFAULT) {
    style.transform = `scale(${resolvedZoom})`
    style.transformOrigin = `${resolvedFocus.x}% ${resolvedFocus.y}%`
  }
  return style
}
