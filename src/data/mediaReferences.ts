import { hasMediaPrefix } from './mediaPaths'

/**
 * Media-aware traversal for editorial data.
 *
 * Only schema-defined media fields are inspected. This prevents editorial
 * prose that happens to start with `/images/` or `/files/` from being treated
 * as a stored R2 path by the build, media verification or the CMS.
 */
const MEDIA_KEYS = new Set([
  'src',
  'darkSrc',
  'light',
  'dark',
  'photo',
  'customIcon',
  'cvFile',
  'image',
  'images',
  'file',
  'files',
  'media',
  'cover',
  'gallery',
  'avatar',
  'thumbnail',
  'poster',
  'ogImage',
  'logo',
  'asset',
  'assets',
])

/** Descriptive text inside a media object must never be rewritten as a path. */
const TEXT_KEYS = new Set([
  'alt',
  'caption',
  'credit',
  'label',
  'title',
  'description',
  'text',
  'quote',
  'summary',
  'body',
  'code',
  'href',
  'url',
  'name',
  'meta',
])

function childMediaContext(key: string, parentMedia: boolean): boolean {
  if (TEXT_KEYS.has(key)) return false
  return parentMedia || MEDIA_KEYS.has(key)
}

export function collectMediaEntries(value: unknown): Map<string, string[]> {
  const paths = new Map<string, string[]>()

  function visit(item: unknown, field: string, mediaContext: boolean): void {
    if (typeof item === 'string') {
      if (mediaContext && hasMediaPrefix(item)) {
        const fields = paths.get(item) ?? []
        if (!fields.includes(field)) fields.push(field)
        paths.set(item, fields)
      }
      return
    }
    if (Array.isArray(item)) {
      item.forEach((child, index) => {
        visit(child, field ? `${field}.${index}` : String(index), mediaContext)
      })
      return
    }
    if (item && typeof item === 'object') {
      for (const [key, child] of Object.entries(item)) {
        visit(child, field ? `${field}.${key}` : key, childMediaContext(key, mediaContext))
      }
    }
  }

  visit(value, '', false)
  return paths
}

export function collectMediaPaths(value: unknown): string[] {
  return [...collectMediaEntries(value).keys()]
}

function isMediaString(key: string, parentMedia: boolean): boolean {
  return childMediaContext(key, parentMedia)
}

/** Rewrite every media string to `base + path`, leaving prose untouched. */
export function resolveMediaPaths<T>(value: T, base: string): T {
  const prefix = base.replace(/\/+$/, '')
  if (!prefix) return value

  function visit(item: unknown, key: string, parentMedia: boolean): unknown {
    if (typeof item === 'string') {
      return isMediaString(key, parentMedia) && hasMediaPrefix(item) ? prefix + item : item
    }
    if (Array.isArray(item)) {
      return item.map((child) => visit(child, key, parentMedia))
    }
    if (item && typeof item === 'object') {
      return Object.fromEntries(
        Object.entries(item).map(([childKey, child]) => [
          childKey,
          visit(child, childKey, childMediaContext(childKey, parentMedia)),
        ]),
      )
    }
    return item
  }

  return visit(value, '', false) as T
}

/** Return any media path still stored as a relative R2 path. */
export function unresolvedMediaPaths(value: unknown): string[] {
  return collectMediaPaths(value).filter((path) => hasMediaPrefix(path))
}
