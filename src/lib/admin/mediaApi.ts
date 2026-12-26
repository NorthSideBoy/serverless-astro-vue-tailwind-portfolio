import { isSafeMediaPath, isMediaPath } from '@/data/mediaPaths'

export type MediaKind = 'image' | 'file' | 'svg'
export type MediaScope = 'projects' | 'articles' | 'tech-icons' | 'reviews' | 'cv'
export type MediaAsset = { path: string; size: number; uploaded: string; type: string }
export type StorageFilter = 'all' | 'image' | 'file' | 'svg'
export type StorageFolder = { prefix: string; name: string }
export type StoragePage = {
  prefix: string
  folders: StorageFolder[]
  items: MediaAsset[]
  cursor: string | null
}
export type StorageReplacement = {
  path: string
  previousPath?: string
  referencesUpdated: number
  retainedOriginal: boolean
}
export type TrashAsset = {
  trashKey: string
  path: string
  size: number
  uploaded: string
  type: string
}
export type TrashPage = { items: TrashAsset[]; cursor: string | null }

export class MediaApiError extends Error {
  references: string[]

  constructor(message: string, references: string[] = []) {
    super(message)
    this.name = 'MediaApiError'
    this.references = references
  }
}

function endpoint(path = '/assets'): URL {
  const configured = String(import.meta.env.PUBLIC_ADMIN_MEDIA_API_URL ?? '').trim().replace(/\/+$/, '')
  if (!configured) throw new Error('La gestión de archivos no está configurada. Revisa la configuración.')
  const url = new URL(`${configured}${path}`)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new Error('La conexión con el servicio de archivos no es segura.')
  }
  return url
}

function mediaErrorFromData(data: any): MediaApiError {
  const references = Array.isArray(data?.references)
    ? data.references.filter((reference: unknown): reference is string => typeof reference === 'string')
    : []
  return new MediaApiError(
    typeof data?.error === 'string' ? data.error : 'No se pudo acceder al almacenamiento.',
    references,
  )
}

async function mediaRequest(url: URL, init: RequestInit): Promise<any> {
  // AdminApp has already checked the claim, but the Worker checks it again for
  // every operation. Never cache an ID token or put it in the URL.
  const { getFirebaseAuth } = await import('@/lib/firebase/client')
  const user = (await getFirebaseAuth()).currentUser
  if (!user) throw new Error('Inicia sesión para administrar archivos.')
  const token = await user.getIdToken()
  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: init.signal ?? AbortSignal.timeout(120_000),
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      throw new MediaApiError('La operación tardó demasiado. Inténtalo de nuevo.')
    }
    throw new MediaApiError('No se pudo conectar con el almacenamiento. Revisa la conexión.')
  }
  const data = await response.json().catch(() => null)
  if (!response.ok) throw mediaErrorFromData(data)
  return data
}

function isStorageFolder(prefix: string): boolean {
  return /^(?:images|files)\/(?:[a-zA-Z0-9_-]+\/)*$/.test(prefix)
    && !prefix.includes('//') && !prefix.includes('..') && prefix.length < 512
}

function validAssetPath(path: unknown): path is string {
  return typeof path === 'string' && isMediaPath(path) && isSafeMediaPath(path)
}

function validTrashKey(trashKey: unknown): trashKey is string {
  return typeof trashKey === 'string'
    && trashKey.startsWith('trash/')
    && trashKey.length < 1024
    && !trashKey.includes('..')
    && !trashKey.includes('//')
}

function fileType(file: File): string {
  if (file.type) return file.type
  const extension = file.name.slice(file.name.lastIndexOf('.') + 1).toLowerCase()
  if (extension === 'pdf') return 'application/pdf'
  if (extension === 'svg') return 'image/svg+xml'
  if (extension === 'png') return 'image/png'
  if (extension === 'jpg' || extension === 'jpeg') return 'image/jpeg'
  if (extension === 'webp') return 'image/webp'
  if (extension === 'avif') return 'image/avif'
  return ''
}

function assetItems(data: unknown): MediaAsset[] {
  return Array.isArray(data) ? data.filter((item: MediaAsset): item is MediaAsset =>
    validAssetPath(item?.path)
    && Number.isFinite(item?.size)
    && typeof item?.uploaded === 'string'
    && typeof item?.type === 'string') : []
}

export async function browseStorage(options: {
  prefix: string
  filter: StorageFilter
  cursor?: string
}): Promise<StoragePage> {
  const url = endpoint()
  url.searchParams.set('prefix', options.prefix)
  url.searchParams.set('filter', options.filter)
  if (options.cursor) url.searchParams.set('cursor', options.cursor)
  const data = await mediaRequest(url, { method: 'GET' })
  const folders: StorageFolder[] = Array.isArray(data?.folders)
    ? data.folders.filter((folder: StorageFolder) =>
      typeof folder?.prefix === 'string'
      && isStorageFolder(folder.prefix)
      && typeof folder?.name === 'string')
    : []
  return {
    prefix: typeof data?.prefix === 'string' && isStorageFolder(data.prefix) ? data.prefix : options.prefix,
    folders,
    items: assetItems(data?.items),
    cursor: typeof data?.cursor === 'string' ? data.cursor : null,
  }
}

export async function listTrash(cursor?: string): Promise<TrashPage> {
  const url = endpoint()
  url.searchParams.set('trash', '1')
  if (cursor) url.searchParams.set('cursor', cursor)
  const data = await mediaRequest(url, { method: 'GET' })
  return {
    items: Array.isArray(data?.items)
      ? data.items.filter((item: TrashAsset): item is TrashAsset =>
        typeof item?.trashKey === 'string'
        && item.trashKey.startsWith('trash/')
        && item.trashKey.length < 1024
        && validAssetPath(item?.path)
        && Number.isFinite(item?.size)
        && typeof item?.uploaded === 'string'
        && typeof item?.type === 'string')
      : [],
    cursor: typeof data?.cursor === 'string' ? data.cursor : null,
  }
}

function uploadPrefix(scope: MediaScope, file: File): string {
  if (scope === 'cv') return 'files/'
  if (file.type === 'application/pdf') return 'files/articles/'
  if (scope === 'tech-icons') return 'images/tech-icons/'
  return `images/${scope}/`
}

export async function uploadMedia(
  file: File,
  scope: MediaScope,
  signal?: AbortSignal,
  onProgress?: (fraction: number) => void,
): Promise<string> {
  const url = endpoint('/assets/upload')
  url.searchParams.set('prefix', uploadPrefix(scope, file))
  // AdminApp has already checked the claim, but the Worker checks it again for
  // every operation. Never cache an ID token or put it in the URL.
  const { getFirebaseAuth } = await import('@/lib/firebase/client')
  const user = (await getFirebaseAuth()).currentUser
  if (!user) throw new Error('Inicia sesión para administrar archivos.')
  const token = await user.getIdToken()
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  return await new Promise<string>((resolve, reject) => {
    const request = new XMLHttpRequest()
    request.open('POST', url.toString())
    request.responseType = 'json'
    request.timeout = 120_000
    request.setRequestHeader('authorization', `Bearer ${token}`)
    request.setRequestHeader('content-type', fileType(file))
    const abort = () => request.abort()
    const cleanup = () => signal?.removeEventListener('abort', abort)
    signal?.addEventListener('abort', abort, { once: true })
    request.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress?.(Math.min(1, event.loaded / event.total))
      }
    }
    request.onload = () => {
      cleanup()
      const data = request.response ?? (() => {
        try { return JSON.parse(request.responseText) } catch { return null }
      })()
      if (request.status >= 200 && request.status < 300) {
        if (!validAssetPath(data?.path)) {
          reject(new Error('No se recibió una ruta válida.'))
          return
        }
        onProgress?.(1)
        resolve(data.path)
        return
      }
      reject(mediaErrorFromData(data))
    }
    request.onerror = () => {
      cleanup()
      reject(new MediaApiError('No se pudo conectar con el almacenamiento. Revisa la conexión.'))
    }
    request.ontimeout = () => {
      cleanup()
      reject(new MediaApiError('La operación tardó demasiado. Inténtalo de nuevo.'))
    }
    request.onabort = () => {
      cleanup()
      reject(new DOMException('Aborted', 'AbortError'))
    }
    request.send(file)
  })
}

export async function uploadStorage(
  file: File,
  options: { prefix: string; name?: string },
  signal?: AbortSignal,
): Promise<string> {
  const url = endpoint('/assets/upload')
  url.searchParams.set('prefix', options.prefix)
  if (options.name) url.searchParams.set('name', options.name)
  const data = await mediaRequest(url, {
    method: 'POST',
    headers: { 'content-type': fileType(file) },
    body: file,
    signal,
  })
  if (!validAssetPath(data.path)) throw new Error('No se recibió una ruta válida.')
  return data.path
}

export async function renameStorage(from: string, to: string): Promise<{
  path: string
  referencesUpdated: number
  retainedOriginal: boolean
}> {
  if (!validAssetPath(from) || !validAssetPath(to)) throw new Error('Ruta no válida.')
  const data = await mediaRequest(endpoint('/assets/rename'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ from, to }),
  })
  if (!validAssetPath(data.path)) throw new Error('No se recibió una ruta válida.')
  return {
    path: data.path,
    referencesUpdated: Number.isInteger(data.referencesUpdated) ? data.referencesUpdated : 0,
    retainedOriginal: data.retainedOriginal === true,
  }
}

export async function replaceStorage(
  path: string,
  file: File,
  signal?: AbortSignal,
): Promise<StorageReplacement> {
  if (!validAssetPath(path)) throw new Error('Ruta no válida.')
  const url = endpoint('/assets/replace')
  url.searchParams.set('path', path)
  const data = await mediaRequest(url, {
    method: 'POST',
    headers: { 'content-type': fileType(file) },
    body: file,
    signal,
  })
  if (!validAssetPath(data.path)) throw new Error('No se recibió una ruta válida.')
  const previousPath = validAssetPath(data.previousPath) ? data.previousPath : path
  return {
    path: data.path,
    previousPath,
    referencesUpdated: Number.isInteger(data.referencesUpdated) ? data.referencesUpdated : 0,
    retainedOriginal: data.retainedOriginal === true,
  }
}

export async function deleteMedia(path: string): Promise<{ removed: string; trashKey: string | null }> {
  if (!isMediaPath(path) || !isSafeMediaPath(path)) throw new Error('Ruta no válida.')
  const url = endpoint()
  url.searchParams.set('path', path)
  const data = await mediaRequest(url, { method: 'DELETE' })
  return {
    removed: typeof data?.removed === 'string' ? data.removed : path,
    trashKey: typeof data?.trashKey === 'string' ? data.trashKey : null,
  }
}

export async function restoreMedia(trashKey: string): Promise<string> {
  if (!validTrashKey(trashKey)) throw new Error('La papelera no es válida.')
  const data = await mediaRequest(endpoint('/assets/restore'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ trashKey }),
  })
  if (!validAssetPath(data?.restored)) throw new Error('No se recibió una ruta válida.')
  return data.restored
}

export async function discardTrash(trashKey: string): Promise<void> {
  if (!validTrashKey(trashKey)) throw new Error('La papelera no es válida.')
  const data = await mediaRequest(endpoint('/assets/discard'), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ trashKey }),
  })
  if (data?.discarded !== trashKey) throw new Error('No se pudo confirmar el descarte.')
}
