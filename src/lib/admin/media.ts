import { mediaUrl } from '@/components/admin/lib/format'

type MediaOptions = {
  resolveUrl?: (path: string) => string
  fetchHead?: (url: string, init: RequestInit) => Promise<Response>
  /** Disable the short success cache in tests or diagnostics. */
  useCache?: boolean
}

const MEDIA_CHECK_TTL = 5 * 60 * 1000
const mediaCheckCache = new Map<string, number>()

/** Successful checks are valid for a few minutes; failures are always retried. */
export function clearMediaCheckCache(): void {
  mediaCheckCache.clear()
}

export type MediaIssue = { path: string; field: string; message: string }

function mediaReferences(value: unknown): Map<string, string[]> {
  const paths = new Map<string, string[]>()

  function visit(item: unknown, field: string): void {
    if (typeof item === 'string') {
      if (item.startsWith('/images/') || item.startsWith('/files/')) {
        paths.set(item, [...(paths.get(item) ?? []), field])
      }
    } else if (Array.isArray(item)) {
      item.forEach((child, index) => visit(child, field ? `${field}.${index}` : String(index)))
    } else if (item && typeof item === 'object') {
      Object.entries(item).forEach(([key, child]) => visit(child, field ? `${field}.${key}` : key))
    }
  }

  visit(value, '')
  return paths
}

export function referencedMediaPaths(value: unknown): string[] {
  return [...mediaReferences(value).keys()]
}

/**
 * A valid Firestore path does not imply that its R2 object exists. Check the
 * same public URL that the built site will use before committing the document.
  * HEAD validates the public serving origin, independently of the media
  * Worker's protected upload and explicit-delete operations.
 */
export async function checkMediaIssues(
  value: unknown,
  options: MediaOptions = {},
): Promise<MediaIssue[]> {
  const resolveUrl = options.resolveUrl ?? mediaUrl
  const fetchHead = options.fetchHead ?? fetch

  const references = mediaReferences(value)
  const paths = [...references.keys()]
  const useCache = options.useCache !== false
  const checked = await Promise.all(paths.map(async (path) => {
    const url = resolveUrl(path)
    if (!url.startsWith('https://')) {
      return `${path}: falta configurar el dominio público del almacenamiento.`
    }
    const cachedUntil = useCache ? mediaCheckCache.get(url) : undefined
    if (cachedUntil && cachedUntil > Date.now()) return null
    try {
      const response = await fetchHead(url, {
        method: 'HEAD',
        signal: AbortSignal.timeout(8000),
      })
      if (!response.ok) return `${path}: el archivo no existe o no está disponible.`
      const type = response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase()
      if (path.startsWith('/images/') && !type?.startsWith('image/')) {
        return `${path}: no es una imagen válida.`
      }
      if (path.startsWith('/files/') && (!type || type === 'text/html')) {
        return `${path}: no es un archivo válido.`
      }
      if (useCache) mediaCheckCache.set(url, Date.now() + MEDIA_CHECK_TTL)
      return null
    } catch {
      return `${path}: no se pudo comprobar el archivo. Revisa la conexión y CORS.`
    }
  }))
  return checked.flatMap((message, index) => message
    ? (references.get(paths[index]!) ?? []).map((field) => ({
      path: paths[index]!,
      field,
      message,
    }))
    : [])
}

export async function checkMediaAvailability(
  value: unknown,
  options: MediaOptions = {},
): Promise<string[]> {
  const issues = await checkMediaIssues(value, options)
  return [...new Set(issues.map((issue) => issue.message))]
}
