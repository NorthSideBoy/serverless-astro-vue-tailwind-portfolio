import { aspectLabel, effectiveAspectValue } from '@/data/imageAspect'
import { imageFitLabel } from '@/data/imageFit'

/**
 * One badge vocabulary for every image editing surface:
 * `proporción · ajuste`, with `fijo` for locked frames and an optional
 * purpose suffix for special crops (avatar, SVG mask).
 */
export function imagePreviewLabel(options: {
  aspect?: unknown
  width?: unknown
  height?: unknown
  fit?: unknown
  fallbackAspect?: string
  locked?: boolean
  purpose?: string
}): string {
  const ratio = aspectLabel(
    effectiveAspectValue(
      options.aspect,
      options.width,
      options.height,
      options.fallbackAspect ?? 'original',
    ),
  )
  const parts = [
    options.locked ? `${ratio} fijo` : ratio,
    imageFitLabel(options.fit),
  ]
  if (options.purpose) parts.push(options.purpose)
  return parts.join(' · ')
}
