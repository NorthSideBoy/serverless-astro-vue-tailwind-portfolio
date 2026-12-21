import { DOMParser } from '@xmldom/xmldom'

export const MAX_BYTES = 10 * 1024 * 1024
export const CACHE_CONTROL = 'public, max-age=31536000, immutable'
/**
 * Human-readable keys are stable URLs. They must revalidate so deleting and
 * re-uploading the same name cannot serve stale bytes from a browser cache.
 * Content-addressed keys keep the immutable policy.
 */
export const CACHE_CONTROL_REVALIDATE = 'public, max-age=0, must-revalidate'
export const CACHE_CONTROL_TRASH = 'no-store'
export const TRASH_PREFIX = 'trash/'
export const MAX_PATH_LENGTH = 512
export const MAX_TRASH_KEY_LENGTH = 1024
export type MediaKind = 'image' | 'file' | 'svg'
export type StorageFilter = 'all' | 'image' | 'file' | 'svg'

const types = {
  'image/png': { extension: 'png', kind: 'image' },
  'image/jpeg': { extension: 'jpg', kind: 'image' },
  'image/webp': { extension: 'webp', kind: 'image' },
  'image/avif': { extension: 'avif', kind: 'image' },
  'image/svg+xml': { extension: 'svg', kind: 'svg' },
  'application/pdf': { extension: 'pdf', kind: 'file' },
} as const

export type PreparedFile = {
  bytes: Uint8Array
  type: string
  kind: MediaKind
  extension: string
  contentDisposition?: string
}

export function validPath(path: string): boolean {
  return /^(?:\/images\/|\/files\/)[a-zA-Z0-9/_-]+\.[a-zA-Z0-9]+$/.test(path)
    && !path.includes('//') && !path.includes('..') && path.length < MAX_PATH_LENGTH
}

/** A virtual folder inside the two public media roots. R2 only stores keys,
 * so a prefix must end with `/`; the explorer never exposes other prefixes. */
export function validPrefix(prefix: string): boolean {
  if (prefix === '') return true
  return /^(?:images|files)\/(?:[a-zA-Z0-9_-]+\/)*$/.test(prefix)
    && !prefix.includes('//') && prefix.length < MAX_PATH_LENGTH
}

export function listPrefix(kind: MediaKind): string {
  if (kind === 'svg') return 'images/tech-icons/'
  return kind === 'file' ? 'files/' : 'images/'
}

function hasSignature(bytes: Uint8Array, type: string): boolean {
  if (type === 'image/png') return bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => bytes[i] === b)
  if (type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (type === 'image/webp') return new TextDecoder().decode(bytes.subarray(0, 4)) === 'RIFF'
    && new TextDecoder().decode(bytes.subarray(8, 12)) === 'WEBP'
  if (type === 'image/avif') return new TextDecoder().decode(bytes.subarray(4, 12)).startsWith('ftypavif')
    || new TextDecoder().decode(bytes.subarray(4, 12)).startsWith('ftypavis')
  if (type === 'application/pdf') return new TextDecoder().decode(bytes.subarray(0, 5)) === '%PDF-'
  return type === 'image/svg+xml'
}

const safeTags = new Set(['svg', 'g', 'path', 'circle', 'rect', 'ellipse', 'line', 'polyline', 'polygon'])
const safeAttributes = new Set([
  'viewBox', 'd', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
  'fill-rule', 'clip-rule', 'x', 'y', 'x1', 'y1', 'x2', 'y2', 'cx', 'cy', 'r', 'rx', 'ry',
  'width', 'height', 'points', 'opacity',
])
const numeric = /^[\d .,+\-eE]+$/
const pathData = /^[\d .,+\-eEmMlLhHvVcCsSqQtTaAzZ]+$/
const color = /^(?:none|currentColor|#[0-9a-fA-F]{3,8})$/

/** Rebuild a small icon from an allowlisted XML subset. No scripts, links,
 * styles, entities, event handlers, external resources or foreignObject. */
export function sanitizeIcon(svg: string): string {
  if (/<!DOCTYPE|<!ENTITY|<\?/i.test(svg) || svg.length > 100_000) throw new Error('SVG_UNSAFE')
  const document = new DOMParser({ onError: () => { throw new Error('SVG_UNSAFE') } })
    .parseFromString(svg, 'image/svg+xml')
  if (document.documentElement?.tagName !== 'svg') throw new Error('SVG_UNSAFE')

  type XmlNode = NonNullable<NonNullable<typeof document.documentElement>['parentNode']>
  function render(node: XmlNode): string {
    if (node.nodeType === 3) {
      if (node.textContent?.trim()) throw new Error('SVG_UNSAFE')
      return ''
    }
    if (node.nodeType !== 1) throw new Error('SVG_UNSAFE')
    const element = node as NonNullable<typeof document.documentElement>
    const tag = element.tagName
    if (!safeTags.has(tag)) throw new Error('SVG_UNSAFE')
    const attributes: string[] = []
    for (let i = 0; i < element.attributes.length; i++) {
      const attr = element.attributes.item(i)!
      if (attr.name === 'xmlns' && tag === 'svg' && attr.value === 'http://www.w3.org/2000/svg') continue
      if (!safeAttributes.has(attr.name)
        || !(attr.name === 'd' ? pathData.test(attr.value)
          : attr.name === 'fill' || attr.name === 'stroke' ? color.test(attr.value)
            : attr.name === 'stroke-linecap' ? ['round', 'butt', 'square'].includes(attr.value)
              : attr.name === 'stroke-linejoin' ? ['round', 'bevel', 'miter'].includes(attr.value)
                : attr.name === 'fill-rule' || attr.name === 'clip-rule' ? ['evenodd', 'nonzero'].includes(attr.value)
                  : numeric.test(attr.value))) throw new Error('SVG_UNSAFE')
      attributes.push(`${attr.name}="${attr.value}"`)
    }
    if (tag === 'svg' && !element.hasAttribute('viewBox')) throw new Error('SVG_UNSAFE')
    let children = ''
    for (let child = element.firstChild; child; child = child.nextSibling) children += render(child)
    return `<${tag}${tag === 'svg' ? ' xmlns="http://www.w3.org/2000/svg"' : ''}${attributes.length ? ` ${attributes.join(' ')}` : ''}>${children}</${tag}>`
  }
  return render(document.documentElement)
}

function prepareFile(body: Uint8Array, mime: string): PreparedFile {
  const type = mime.toLowerCase().split(';')[0]?.trim()
  const spec = types[type as keyof typeof types]
  if (!spec || !body.length || body.length > MAX_BYTES || !hasSignature(body, type)) throw new Error('INVALID_FILE')
  const bytes = spec.kind === 'svg'
    ? new TextEncoder().encode(sanitizeIcon(new TextDecoder('utf-8', { fatal: true, ignoreBOM: false }).decode(body)))
    : body
  return {
    bytes,
    type,
    kind: spec.kind,
    extension: spec.extension,
    contentDisposition: spec.kind === 'file' ? 'attachment' : undefined,
  }
}

export function prepareUpload(body: Uint8Array, mime: string, scope: string): {
  key: string
  bytes: Uint8Array
  type: string
  cacheControl: string
  contentDisposition?: string
} {
  const prepared = prepareFile(body, mime)
  if (!(['projects', 'articles', 'tech-icons', 'reviews', 'cv'] as string[]).includes(scope)) throw new Error('INVALID_FILE')
  if (prepared.kind === 'svg' && !['tech-icons', 'projects', 'articles'].includes(scope)) throw new Error('INVALID_FILE')
  if (prepared.kind === 'file' && !['articles', 'cv'].includes(scope)) throw new Error('INVALID_FILE')
  if (scope === 'cv' && prepared.kind !== 'file') throw new Error('INVALID_FILE')
  if (scope === 'tech-icons' && prepared.kind !== 'svg') throw new Error('INVALID_FILE')
  const folder = prepared.kind === 'file'
    ? (scope === 'cv' ? 'files' : `files/${scope}`)
    : `images/${scope}`
  return {
    key: `${folder}/${crypto.randomUUID().replaceAll('-', '')}.${prepared.extension}`,
    bytes: prepared.bytes,
    type: prepared.type,
    cacheControl: CACHE_CONTROL,
    contentDisposition: prepared.contentDisposition,
  }
}

/** Normalize a user-facing file name to the path alphabet accepted by
 * Firestore, the Worker and the review photo rule. */
export function storageName(value: string): string {
  return value
    .trim()
    .replace(/\.[a-zA-Z0-9]{1,8}$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 80)
}

/** Single media prefix policy shared by upload, replacement and browsing. */
export function keyAllowsKind(key: string, kind: MediaKind): boolean {
  const normalized = key.replace(/^\/+/, '')
  if (normalized.startsWith('files/')) return kind === 'file'
  if (!normalized.startsWith('images/')) return false
  if (normalized.startsWith('images/tech-icons/')) return kind === 'svg'
  if (normalized.startsWith('images/reviews/')) return kind === 'image'
  return kind === 'image' || kind === 'svg'
}

function allowedInPrefix(prefix: string, kind: MediaKind): boolean {
  return keyAllowsKind(prefix, kind)
}

/** Upload into an explicit virtual folder, optionally keeping a readable
 * file name. The extension always comes from the verified MIME type. */
export function prepareStorageUpload(
  body: Uint8Array,
  mime: string,
  prefix: string,
  name = '',
): { key: string; bytes: Uint8Array; type: string; cacheControl: string; contentDisposition?: string } {
  if (!validPrefix(prefix) || prefix === '') throw new Error('INVALID_FILE')
  const prepared = prepareFile(body, mime)
  if (!allowedInPrefix(prefix, prepared.kind)) throw new Error('INVALID_FILE')
  const base = name ? storageName(name) : crypto.randomUUID().replaceAll('-', '')
  if (!base) throw new Error('INVALID_NAME')
  const key = `${prefix}${base}.${prepared.extension}`
  // validPath rejects keys at this length, so accepting an upload that cannot
  // later be renamed or deleted from the explorer would create an orphan.
  if (key.length >= MAX_PATH_LENGTH) throw new Error('INVALID_NAME')
  return {
    key,
    bytes: prepared.bytes,
    type: prepared.type,
    cacheControl: name ? CACHE_CONTROL_REVALIDATE : CACHE_CONTROL,
    contentDisposition: prepared.contentDisposition,
  }
}

export function prepareReplacement(body: Uint8Array, mime: string, path: string): PreparedFile {
  const prepared = prepareFile(body, mime)
  if (!replacementAllowed(path, prepared.kind)) throw new Error('INVALID_FILE')
  return prepared
}

export function replacementAllowed(path: string, kind: MediaKind): boolean {
  return keyAllowsKind(path, kind)
}

/** Object and folder filtering for the explorer, derived from the policy. */
export function filterAllowsKey(key: string, filter: StorageFilter): boolean {
  if (!validPath(`/${key}`)) return false
  if (filter === 'file') return key.startsWith('files/') && /\.pdf$/i.test(key)
  if (filter === 'svg') return key.startsWith('images/tech-icons/') && /\.svg$/i.test(key)
  if (filter === 'image') {
    return key.startsWith('images/')
      && !key.startsWith('images/tech-icons/')
      && /\.(png|jpe?g|webp|avif|svg)$/i.test(key)
  }
  return true
}

export function filterAllowsFolder(prefix: string, filter: StorageFilter): boolean {
  if (!validPrefix(prefix) || prefix === '' || !prefix.endsWith('/')) return false
  if (filter === 'image') return prefix.startsWith('images/') && !prefix.startsWith('images/tech-icons/')
  if (filter === 'file') return prefix.startsWith('files/')
  if (filter === 'svg') return prefix.startsWith('images/tech-icons/')
  return prefix.startsWith('images/') || prefix.startsWith('files/')
}

export function filterAllowsBrowsePrefix(prefix: string, filter: StorageFilter): boolean {
  if (!validPrefix(prefix)) return false
  if (filter === 'image') return prefix.startsWith('images/') && !prefix.startsWith('images/tech-icons/')
  if (filter === 'file') return prefix.startsWith('files/')
  if (filter === 'svg') return prefix.startsWith('images/tech-icons/')
  return prefix === '' || prefix.startsWith('images/') || prefix.startsWith('files/')
}

export function mediaDirectory(path: string): string {
  return path.slice(0, path.lastIndexOf('/') + 1)
}

export function mediaBaseName(path: string): string {
  const file = path.slice(path.lastIndexOf('/') + 1)
  const dot = file.lastIndexOf('.')
  return dot > 0 ? file.slice(0, dot) : file
}

export function mediaExtension(path: string): string {
  const file = path.slice(path.lastIndexOf('/') + 1)
  const dot = file.lastIndexOf('.')
  return dot > 0 ? file.slice(dot + 1).toLowerCase() : ''
}

export function mimeForPath(path: string): string {
  switch (mediaExtension(path)) {
    case 'png': return 'image/png'
    case 'jpg':
    case 'jpeg': return 'image/jpeg'
    case 'webp': return 'image/webp'
    case 'avif': return 'image/avif'
    case 'svg': return 'image/svg+xml'
    case 'pdf': return 'application/pdf'
    default: return 'application/octet-stream'
  }
}

/** Replacements use a new immutable key. Keeping the old key would leave the
 * public CDN and browsers serving the previous bytes for up to a year. */
export async function versionedStorageKey(path: string, extension: string, bytes: Uint8Array): Promise<string> {
  const input = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
  const digest = await crypto.subtle.digest('SHA-256', input)
  const suffix = [...new Uint8Array(digest)].slice(0, 4)
    .map((byte) => byte.toString(16).padStart(2, '0')).join('')
  return `${mediaDirectory(path)}${mediaBaseName(path)}-${suffix}.${extension}`
}

export function randomStorageKey(path: string, extension: string): string {
  return `${mediaDirectory(path)}${mediaBaseName(path)}-${crypto.randomUUID().slice(0, 8)}.${extension}`
}
