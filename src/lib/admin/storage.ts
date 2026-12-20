import type { MediaKind, MediaScope, StorageFilter } from './mediaApi'

export type { StorageFilter }

export function storageFilterFor(kind: MediaKind): StorageFilter {
  return kind === 'file' ? 'file' : kind === 'svg' ? 'svg' : 'image'
}

export function storageRootFor(kind: MediaKind): string {
  return kind === 'file' ? 'files/' : kind === 'svg' ? 'images/tech-icons/' : 'images/'
}

export function storageInitialPrefix(kind: MediaKind, scope: MediaScope): string {
  if (kind === 'svg' || scope === 'tech-icons') return 'images/tech-icons/'
  if (kind === 'file') return scope === 'cv' ? 'files/' : 'files/articles/'
  if (scope === 'articles') return 'images/blog/'
  if (scope === 'reviews') return 'images/reviews/'
  return 'images/'
}

export function storageRootLabel(prefix: string): string {
  if (prefix.startsWith('images/tech-icons/')) return 'Iconos SVG'
  if (prefix.startsWith('files/')) return 'Documentos'
  if (prefix.startsWith('images/')) return 'Imágenes'
  return 'Almacenamiento'
}

export function storageFolderLabel(prefix: string): string {
  const names: Record<string, string> = {
    'images/': 'Imágenes',
    'files/': 'Documentos',
    'images/articles/': 'Artículos',
    'images/projects/': 'Proyectos',
    'images/reviews/': 'Reseñas',
    'images/blog/': 'Blog',
    'images/tech-icons/': 'Iconos SVG',
    'files/articles/': 'Artículos',
  }
  if (names[prefix]) return names[prefix]
  const value = prefix.endsWith('/') ? prefix.slice(0, -1) : prefix
  return value.slice(value.lastIndexOf('/') + 1) || value
}

export function uploadFormatHint(prefix: string): string {
  if (prefix.startsWith('files/')) return 'PDF. Máximo 10 MB.'
  if (prefix.startsWith('images/tech-icons/')) return 'SVG. Máximo 10 MB.'
  if (prefix.startsWith('images/reviews/')) return 'PNG, JPG, WebP o AVIF. Máximo 10 MB.'
  if (prefix.startsWith('images/')) return 'PNG, JPG, WebP, AVIF o SVG. Máximo 10 MB.'
  return 'PNG, JPG, WebP, AVIF, SVG o PDF. Máximo 10 MB.'
}

export function mediaName(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1) || path
}

export function parentPrefix(path: string): string {
  return path.slice(0, path.lastIndexOf('/') + 1)
}

/** Turn a relative folder input into safe path segments. `images/` and
 * `files/` are the only roots; each segment uses the same alphabet as files. */
export function sanitizeFolderPath(value: string): string {
  return value
    .split('/')
    .map((segment) => sanitizeStorageName(segment))
    .filter(Boolean)
    .join('/')
}

export function joinFolderPath(prefix: string, value: string): string {
  const folder = sanitizeFolderPath(value)
  return folder ? `${prefix}${folder}/` : prefix
}

export function breadcrumbs(prefix: string, rootPrefix: string): { label: string; prefix: string }[] {
  const crumbs: { label: string; prefix: string }[] = [{ label: storageRootLabel(rootPrefix), prefix: rootPrefix }]
  if (!prefix.startsWith(rootPrefix)) return crumbs
  const rest = prefix.slice(rootPrefix.length)
  let current = rootPrefix
  for (const segment of rest.split('/').filter(Boolean)) {
    current = `${current}${segment}/`
    crumbs.push({ label: storageFolderLabel(current), prefix: current })
  }
  return crumbs
}

export function visibleStorageFolder(prefix: string, filter: StorageFilter): boolean {
  if (!prefix.startsWith('images/') && !prefix.startsWith('files/')) return false
  if (filter === 'image') return prefix.startsWith('images/') && !prefix.startsWith('images/tech-icons/')
  if (filter === 'file') return prefix.startsWith('files/')
  if (filter === 'svg') return prefix.startsWith('images/tech-icons/')
  return true
}

/** Normalize the file name shown in the rename and upload dialogs. The Worker
 * repeats this validation; the preview is only a convenience. */
export function sanitizeStorageName(value: string): string {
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

export function baseNameOf(path: string): string {
  const file = mediaName(path)
  const dot = file.lastIndexOf('.')
  return dot > 0 ? file.slice(0, dot) : file
}

export function extensionOf(path: string): string {
  const file = mediaName(path)
  const dot = file.lastIndexOf('.')
  return dot > 0 ? file.slice(dot + 1).toLowerCase() : ''
}

export function isImageAsset(path: string): boolean {
  return /\.(png|jpe?g|webp|avif|svg)$/i.test(path)
}

export function formatBytes(size: number): string {
  if (!Number.isFinite(size) || size < 0) return '—'
  if (size < 1024) return `${size} B`
  if (size < 1024 * 1024) return `${(size / 1024).toFixed(size < 10 * 1024 ? 1 : 0)} KB`
  return `${(size / (1024 * 1024)).toFixed(1)} MB`
}

export function acceptForPrefix(prefix: string): string {
  if (prefix.startsWith('files/')) return '.pdf,application/pdf'
  if (prefix.startsWith('images/tech-icons/')) return '.svg,image/svg+xml'
  if (prefix.startsWith('images/reviews/')) return '.png,.jpg,.jpeg,.webp,.avif,image/png,image/jpeg,image/webp,image/avif'
  if (prefix.startsWith('images/')) return '.png,.jpg,.jpeg,.webp,.avif,.svg,image/png,image/jpeg,image/webp,image/avif,image/svg+xml'
  return '.png,.jpg,.jpeg,.webp,.avif,.svg,.pdf,image/png,image/jpeg,image/webp,image/avif,image/svg+xml,application/pdf'
}

export function acceptForPath(path: string): string {
  if (path.startsWith('/files/')) return '.pdf,application/pdf'
  const extension = extensionOf(path)
  if (extension === 'svg') return '.svg,image/svg+xml'
  return '.png,.jpg,.jpeg,.webp,.avif,image/png,image/jpeg,image/webp,image/avif'
}
