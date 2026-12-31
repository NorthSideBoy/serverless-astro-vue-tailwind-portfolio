/**
 * Editorial image framing helpers shared by the CMS and the public site.
 *
 * `aspect` stores how a frame crops the image (16/10, 16/9, original, …).
 * `width`/`height` stay as the image's intrinsic pixel dimensions for
 * `img width/height` attributes and layout stability. Legacy documents
 * without `aspect` keep using width/height as their frame ratio.
 */

export const imageAspectValues = [
  'original',
  '16/10',
  '16/9',
  '3/2',
  '4/3',
  '1/1',
  '4/5',
  '3/4',
] as const

export const IMAGE_ASPECT_PRESETS = [
  { value: '16/10', label: '16:10', width: 16, height: 10 },
  { value: '16/9', label: '16:9', width: 16, height: 9 },
  { value: '3/2', label: '3:2', width: 3, height: 2 },
  { value: '4/3', label: '4:3', width: 4, height: 3 },
  { value: '1/1', label: '1:1', width: 1, height: 1 },
  { value: '4/5', label: '4:5', width: 4, height: 5 },
  { value: '3/4', label: '3:4', width: 3, height: 4 },
] as const

export const IMAGE_ASPECT_CUSTOM_PATTERN = /^[1-9]\d{0,3}\/[1-9]\d{0,3}$/

export type ImageAspectPreset = (typeof IMAGE_ASPECT_PRESETS)[number]['value']

export function isStandardAspect(value: unknown): value is ImageAspectPreset {
  return IMAGE_ASPECT_PRESETS.some((preset) => preset.value === value)
}

export function isValidAspect(value: unknown): value is string {
  return value === 'original'
    || isStandardAspect(value)
    || (typeof value === 'string' && IMAGE_ASPECT_CUSTOM_PATTERN.test(value))
}

export function parseAspectRatio(value: unknown): { width: number; height: number } | null {
  if (typeof value !== 'string') return null
  if (value === 'original') return null
  const preset = IMAGE_ASPECT_PRESETS.find((entry) => entry.value === value)
  if (preset) return { width: preset.width, height: preset.height }
  if (!IMAGE_ASPECT_CUSTOM_PATTERN.test(value)) return null
  const [width, height] = value.split('/').map(Number)
  if (!width || !height) return null
  return { width, height }
}

export function aspectCssValue(value: unknown): string | undefined {
  const ratio = parseAspectRatio(value)
  return ratio ? `${ratio.width} / ${ratio.height}` : undefined
}

function gcd(left: number, right: number): number {
  let a = Math.abs(Math.trunc(left))
  let b = Math.abs(Math.trunc(right))
  while (b) {
    const next = a % b
    a = b
    b = next
  }
  return a || 1
}

export function reduceRatio(width: number, height: number): { width: number; height: number } {
  const divisor = gcd(width, height)
  return { width: Math.max(1, Math.round(width / divisor)), height: Math.max(1, Math.round(height / divisor)) }
}

export function ratioFromDimensions(width: unknown, height: unknown): string | null {
  const w = Number(width)
  const h = Number(height)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null
  const preset = matchingAspectPreset(w, h)
  if (preset) return preset
  const reduced = reduceRatio(w, h)
  return `${reduced.width}/${reduced.height}`
}

export function matchingAspectPreset(width: unknown, height: unknown): ImageAspectPreset | null {
  const w = Number(width)
  const h = Number(height)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null
  const preset = IMAGE_ASPECT_PRESETS.find((entry) => Math.abs(entry.width / entry.height - w / h) < 0.005)
  return preset?.value ?? null
}

/** Value that describes the current frame of cover/media data for the editor. */
export function effectiveAspectValue(
  explicit: unknown,
  width: unknown,
  height: unknown,
  fallback: string = '16/10',
): string {
  if (isValidAspect(explicit)) return explicit
  // Without an explicit aspect, a per-image "original" frame is defined by
  // each image's own dimensions, not by the first image's ratio.
  if (fallback === 'original') return fallback
  const preset = matchingAspectPreset(width, height)
  if (preset) return preset
  const ratio = ratioFromDimensions(width, height)
  if (ratio && IMAGE_ASPECT_CUSTOM_PATTERN.test(ratio)) return ratio
  return fallback
}

/** Value for a width/height pair, reusing a preset when one matches exactly. */
export function aspectValueForRatio(width: number, height: number): string | null {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) return null
  const preset = matchingAspectPreset(width, height)
  if (preset) return preset
  const reduced = reduceRatio(width, height)
  const value = `${reduced.width}/${reduced.height}`
  return isValidAspect(value) ? value : null
}

export function aspectLabel(value: string): string {
  if (value === 'original') return 'Original'
  const ratio = parseAspectRatio(value)
  return ratio ? `${ratio.width}:${ratio.height}` : value
}

export function dimensionsSummary(width: unknown, height: unknown): string | null {
  const w = Number(width)
  const h = Number(height)
  if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null
  const ratio = ratioFromDimensions(w, h)
  let label = ratio ? ratio.replace('/', ':') : ''
  const reduced = reduceRatio(w, h)
  if (label && (reduced.width > 32 || reduced.height > 32)) {
    const value = w / h
    label = value >= 1 ? `${value.toFixed(2)}:1` : `1:${(1 / value).toFixed(2)}`
  }
  return `${Math.round(w)} × ${Math.round(h)} px${label ? ` · ${label}` : ''}`
}

type FrameTarget = {
  aspect?: unknown
  width?: number | null
  height?: number | null
}

/**
 * CSS aspect ratio for article covers. Covers use width/height as the frame
 * ratio when present; otherwise the caller falls back to the site's 16:10.
 */
export function coverAspectStyle(cover: FrameTarget): { aspectRatio: string } | undefined {
  return frameAspectStyle(cover)
}

/**
 * CSS aspect ratio for article body images and gallery items. An explicit
 * non-original aspect wins; otherwise intrinsic dimensions set the frame, and
 * `undefined` lets the image use natural height.
 */
export function frameAspectStyle(target: FrameTarget, override?: unknown): { aspectRatio: string } | undefined {
  const explicit = isValidAspect(override)
    ? override
    : isValidAspect(target.aspect)
      ? target.aspect
      : undefined
  if (explicit && explicit !== 'original') {
    const css = aspectCssValue(explicit)
    if (css) return { aspectRatio: css }
  }
  if (target.width && target.height) return { aspectRatio: `${target.width} / ${target.height}` }
  return undefined
}
