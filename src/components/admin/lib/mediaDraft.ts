import { asNumber, asString, clonePlain, isRecord } from './shared'

export type ProjectMediaType = 'cover' | 'logo' | 'monogram'

export function isProjectMediaType(value: unknown): value is ProjectMediaType {
  return value === 'cover' || value === 'logo' || value === 'monogram'
}

/** Canonical shape for a type the editor has not seen in this session. */
export function blankProjectMedia(type: ProjectMediaType): Record<string, any> {
  switch (type) {
    case 'cover':
      return {
        type: 'cover',
        light: '',
        dark: '',
        alt: { es: '', en: '' },
        width: 1600,
        height: 1000,
        fit: 'cover',
      }
    case 'logo':
      return { type: 'logo', src: '', width: 240, height: 240, fit: 'contain' }
    case 'monogram':
      return { type: 'monogram', label: '' }
  }
}

/**
 * Switch the selected media type without losing values already edited in this
 * session. The saved document still contains only the selected type; after a
 * save or an external draft replacement the caller must clear the cache.
 */
export function switchProjectMedia(
  current: Record<string, any>,
  nextType: ProjectMediaType,
  cache: ReadonlyMap<ProjectMediaType, Record<string, any>>,
): { media: Record<string, any>; cache: Map<ProjectMediaType, Record<string, any>> } {
  const currentType = isProjectMediaType(current.type) ? current.type : 'monogram'
  const nextCache = new Map(cache)
  if (currentType !== nextType) nextCache.set(currentType, clonePlain(current))
  const saved = nextCache.get(nextType)
  return {
    media: saved ? clonePlain(saved) : blankProjectMedia(nextType),
    cache: nextCache,
  }
}

function missing(value: unknown): boolean {
  return !asString(value).trim()
}

function invalidDimension(value: unknown): boolean {
  const number = asNumber(value)
  return number === null || number <= 0
}

/**
 * Explain why the selected media is not publishable yet. The admin preview
 * uses this instead of silently substituting a monogram.
 */
export function projectMediaIssue(media: unknown): string {
  const record = isRecord(media) ? media : {}
  if (!isProjectMediaType(record.type)) return 'Selecciona Portada, Logo o Monograma.'

  if (record.type === 'cover') {
    const missingLight = missing(record.light)
    const missingDark = missing(record.dark)
    if (missingLight && missingDark) return 'La portada necesita las imágenes para tema claro y oscuro.'
    if (missingLight) return 'La portada necesita la imagen para tema claro.'
    if (missingDark) return 'La portada necesita la imagen para tema oscuro.'
    const alt = isRecord(record.alt) ? record.alt : {}
    if (missing(alt.es) || missing(alt.en)) return 'La portada necesita el texto alternativo en ambos idiomas.'
    if (invalidDimension(record.width) || invalidDimension(record.height)) return 'No se pudieron detectar las dimensiones de la portada. Vuelve a subir la imagen o selecciona otra.'
    return ''
  }

  if (record.type === 'logo') {
    if (missing(record.src)) return 'El logo necesita un archivo.'
    if (invalidDimension(record.width) || invalidDimension(record.height)) return 'No se pudieron detectar las dimensiones del logo. Vuelve a subir la imagen o selecciona otra.'
    return ''
  }

  return missing(record.label) ? 'El monograma necesita una o dos letras.' : ''
}
