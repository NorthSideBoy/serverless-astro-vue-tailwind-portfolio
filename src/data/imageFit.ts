/**
 * Editorial image fit vocabulary shared by the CMS, schemas and public site.
 * Values mirror CSS object-fit so the preview matches the published render.
 */

export const imageFitValues = ['cover', 'contain', 'fill', 'none', 'scale-down'] as const
export type ImageFit = (typeof imageFitValues)[number]

export const IMAGE_FIT_OPTIONS = [
  { value: 'cover', label: 'Cubrir', hint: 'Llena el marco y recorta lo que sobra.' },
  { value: 'contain', label: 'Contener', hint: 'Muestra la imagen completa dentro del marco.' },
  { value: 'fill', label: 'Rellenar', hint: 'Estira la imagen para ocupar todo el marco.' },
  { value: 'none', label: 'Sin escalar', hint: 'Mantiene el tamaño original de la imagen.' },
  { value: 'scale-down', label: 'Reducir si es grande', hint: 'Tamaño original, reducido solo si no cabe en el marco.' },
] as const satisfies readonly { value: ImageFit; label: string; hint: string }[]

/** Everyday editorial choices first; CSS-only values live under advanced. */
export const IMAGE_FIT_PRIMARY_OPTIONS = IMAGE_FIT_OPTIONS.filter(
  (option) => option.value === 'cover' || option.value === 'contain',
)
export const IMAGE_FIT_ADVANCED_OPTIONS = IMAGE_FIT_OPTIONS.filter(
  (option) => option.value !== 'cover' && option.value !== 'contain',
)

export function isImageFit(value: unknown): value is ImageFit {
  return typeof value === 'string' && (imageFitValues as readonly string[]).includes(value)
}

export function imageFitHint(value: unknown): string {
  return IMAGE_FIT_OPTIONS.find((option) => option.value === value)?.hint ?? IMAGE_FIT_OPTIONS[0].hint
}

export function imageFitLabel(value: unknown, fallback: ImageFit = 'cover'): string {
  const fit = isImageFit(value) ? value : fallback
  return IMAGE_FIT_OPTIONS.find((option) => option.value === fit)?.label ?? fit
}

const FIT_CLASSES: Record<ImageFit, string> = {
  cover: 'object-cover',
  contain: 'object-contain',
  fill: 'object-fill',
  none: 'object-none',
  'scale-down': 'object-scale-down',
}

/** Literal Tailwind classes so the production build always keeps them. */
export function imageFitClass(value: unknown, fallback: ImageFit = 'cover'): string {
  return FIT_CLASSES[isImageFit(value) ? value : fallback]
}

export function imageFitCss(value: unknown, fallback: ImageFit = 'cover'): ImageFit {
  return isImageFit(value) ? value : fallback
}
