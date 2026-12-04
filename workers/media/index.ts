import { requireAdminToken } from './auth'
import { findReferences, rewriteReferences } from './references'
import {
  CACHE_CONTROL,
  MAX_BYTES,
  listPrefix,
  mediaDirectory,
  mimeForPath,
  prepareReplacement,
  prepareStorageUpload,
  prepareUpload,
  randomStorageKey,
  validPath,
  validPrefix,
  versionedStorageKey,
  type MediaKind,
} from './files'

export interface MediaBucket {
  list(options: {
    prefix: string
    cursor?: string
    limit: number
    include: string[]
    delimiter?: string
  }): Promise<{
    objects: { key: string; size: number; uploaded: Date; httpMetadata?: { contentType?: string } }[]
    delimitedPrefixes?: string[]
    truncated: boolean
    cursor?: string
  }>
  get(key: string): Promise<{
    body: ReadableStream
    arrayBuffer(): Promise<ArrayBuffer>
    httpMetadata?: { contentType?: string; cacheControl?: string }
    etag?: string
    size: number
  } | null>
  put(key: string, body: Uint8Array, options: {
    httpMetadata: { contentType: string; cacheControl: string }
    onlyIf: { etagDoesNotMatch: string }
  }): Promise<unknown | null>
  head(key: string): Promise<{ etag?: string } | null>
  delete(key: string): Promise<void>
}

export interface Env {
  MEDIA: MediaBucket
  FIREBASE_PROJECT_ID: string
  ALLOWED_ORIGINS: string
}

type StorageFilter = 'all' | 'image' | 'file' | 'svg'

function json(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })
}

function cors(origin: string, env: Env): Record<string, string> | null {
  const allowed = env.ALLOWED_ORIGINS.split(',').map((value) => value.trim())
  if (!allowed.includes(origin) || !origin) return null
  return {
    'access-control-allow-origin': origin,
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type, X-Media-Scope',
    'access-control-max-age': '600',
    vary: 'Origin',
  }
}

async function readUpload(request: Request): Promise<Uint8Array> {
  const reader = request.body!.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.byteLength
    if (total > MAX_BYTES) {
      await reader.cancel()
      throw new Error('FILE_TOO_LARGE')
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(total)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

async function readJson(request: Request): Promise<Record<string, unknown>> {
  const text = await request.text()
  if (!text || text.length > 4096) throw new Error('INVALID_BODY')
  const parsed = JSON.parse(text) as unknown
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('INVALID_BODY')
  return parsed as Record<string, unknown>
}

function filterFrom(value: string | null): StorageFilter {
  return value === 'image' || value === 'file' || value === 'svg' ? value : 'all'
}

function sameBytes(left: Uint8Array, right: Uint8Array): boolean {
  return left.length === right.length && left.every((byte, index) => byte === right[index])
}

function filterObject(key: string, filter: StorageFilter): boolean {
  if (!validPath(`/${key}`)) return false
  if (filter === 'image') {
    return /\.(png|jpe?g|webp|avif|svg)$/i.test(key)
      && !key.startsWith('images/tech-icons/')
  }
  if (filter === 'file') return key.startsWith('files/') && /\.pdf$/i.test(key)
  if (filter === 'svg') return key.startsWith('images/tech-icons/') && /\.svg$/i.test(key)
  return true
}

function filterFolder(prefix: string, filter: StorageFilter): boolean {
  if (!validPrefix(prefix) || prefix === '' || !prefix.endsWith('/')) return false
  if (filter === 'image') return prefix.startsWith('images/') && !prefix.startsWith('images/tech-icons/')
  if (filter === 'file') return prefix.startsWith('files/')
  if (filter === 'svg') return prefix.startsWith('images/tech-icons/')
  return prefix.startsWith('images/') || prefix.startsWith('files/')
}

function validBrowsePrefix(prefix: string, filter: StorageFilter): boolean {
  if (!validPrefix(prefix)) return false
  if (filter === 'image') return prefix.startsWith('images/') && !prefix.startsWith('images/tech-icons/')
  if (filter === 'file') return prefix.startsWith('files/')
  if (filter === 'svg') return prefix.startsWith('images/tech-icons/')
  return prefix === '' || prefix.startsWith('images/') || prefix.startsWith('files/')
}

async function listAssets(url: URL, env: Env, headers: HeadersInit): Promise<Response> {
  const legacyKind = url.searchParams.get('kind')
  const filter: StorageFilter = legacyKind === 'image'
    ? 'image'
    : legacyKind === 'svg' ? 'svg'
      : legacyKind === 'file' ? 'all'
        : filterFrom(url.searchParams.get('filter'))
  const prefix = url.searchParams.get('prefix')
    ?? (legacyKind === 'image' || legacyKind === 'svg' || legacyKind === 'file' ? listPrefix(legacyKind as MediaKind) : '')
  const cursor = url.searchParams.get('cursor') ?? undefined
  if (!validBrowsePrefix(prefix, filter)) return json({ error: 'No se pudo abrir la carpeta.' }, 400, headers)
  if (cursor && cursor.length > 2048) return json({ error: 'No se pudo cargar la página.' }, 400, headers)

  const result = await env.MEDIA.list({
    prefix,
    ...(cursor ? { cursor } : {}),
    limit: 48,
    include: ['httpMetadata'],
    delimiter: '/',
  })
  const baseFolders = prefix === '' && filter === 'all' ? ['images/', 'files/'] : []
  const folders = [...new Set([...baseFolders, ...(result.delimitedPrefixes ?? [])])]
    .filter((folder) => filterFolder(folder, filter))
    .sort((a, b) => a.localeCompare(b))
  const items = result.objects
    .filter((object) => filterObject(object.key, filter))
    .map((object) => ({
      path: `/${object.key}`,
      size: object.size,
      uploaded: object.uploaded.toISOString(),
      type: object.httpMetadata?.contentType ?? '',
    }))

  if (legacyKind) {
    return json({ items, cursor: result.truncated ? result.cursor ?? null : null }, 200, headers)
  }
  return json({
    prefix,
    folders: folders.map((value) => ({ prefix: value, name: value.slice(prefix.length, -1) })),
    items,
    cursor: result.truncated ? result.cursor ?? null : null,
  }, 200, headers)
}

async function uploadAsset(request: Request, url: URL, env: Env, headers: HeadersInit): Promise<Response> {
  const declared = request.headers.get('content-length')
  if (!request.body || (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES))) {
    return json({ error: 'El archivo supera los 10 MB.' }, 413, headers)
  }
  let body: Uint8Array
  try {
    body = await readUpload(request)
  } catch {
    return json({ error: 'El archivo supera los 10 MB.' }, 413, headers)
  }

  let upload
  try {
    upload = prepareStorageUpload(
      body,
      request.headers.get('content-type') ?? '',
      url.searchParams.get('prefix') ?? '',
      url.searchParams.get('name') ?? '',
    )
  } catch (cause) {
    if (cause instanceof Error && cause.message === 'INVALID_NAME') {
      return json({ error: 'Usa solo letras, números, guiones y guiones bajos.' }, 400, headers)
    }
    return json({ error: 'Formato no válido. Usa PNG, JPG, WebP, AVIF, SVG o PDF.' }, 400, headers)
  }
  const result = await env.MEDIA.put(upload.key, upload.bytes, {
    onlyIf: { etagDoesNotMatch: '*' },
    httpMetadata: { contentType: upload.type, cacheControl: CACHE_CONTROL },
  })
  if (!result) return json({ error: 'Ya existe un archivo con ese nombre.' }, 409, headers)
  return json({ path: `/${upload.key}` }, 201, headers)
}

function errorResponse(cause: unknown, headers: HeadersInit): Response {
  if (cause instanceof Error) {
    if (cause.message === 'FILE_TOO_LARGE') {
      return json({ error: 'El archivo supera los 10 MB.' }, 413, headers)
    }
    if (cause.message === 'INVALID_FILE') {
      return json({ error: 'Formato no válido. Usa PNG, JPG, WebP, AVIF, SVG o PDF.' }, 400, headers)
    }
    if (cause.message === 'INVALID_NAME' || cause.message === 'INVALID_BODY') {
      return json({ error: 'No se pudo leer la operación.' }, 400, headers)
    }
  }
  return json({ error: 'No se pudo completar la operación. Inténtalo de nuevo.' }, 503, headers)
}

async function renameAsset(
  request: Request,
  env: Env,
  token: string,
  headers: HeadersInit,
  dependencies: {
    references?: typeof findReferences
    rewrite?: typeof rewriteReferences
  },
): Promise<Response> {
  let body: Record<string, unknown>
  try {
    body = await readJson(request)
  } catch {
    return json({ error: 'No se pudo leer la operación.' }, 400, headers)
  }
  const from = typeof body.from === 'string' ? body.from : ''
  const to = typeof body.to === 'string' ? body.to : ''
  if (!validPath(from) || !validPath(to)) return json({ error: 'El archivo no es válido.' }, 400, headers)
  if (from === to) return json({ path: to, referencesUpdated: 0, retainedOriginal: false }, 200, headers)
  if (mediaDirectory(from) !== mediaDirectory(to)) {
    return json({ error: 'No se puede mover a otra carpeta.' }, 400, headers)
  }

  const source = await env.MEDIA.get(from.slice(1))
  if (!source) return json({ error: 'El archivo ya no existe.' }, 404, headers)

  const references = await (dependencies.references ?? findReferences)(from, env.FIREBASE_PROJECT_ID, token)
  const bytes = new Uint8Array(await source.arrayBuffer())
  let copied = false
  if (await env.MEDIA.head(to.slice(1))) {
    // A previous attempt may have copied the object but failed while rewriting
    // references. Only resume when the target holds the exact same bytes.
    const existing = await env.MEDIA.get(to.slice(1))
    if (!existing) return json({ error: 'Ya existe un archivo con ese nombre.' }, 409, headers)
    const existingBytes = new Uint8Array(await existing.arrayBuffer())
    if (!sameBytes(bytes, existingBytes)) {
      return json({ error: 'Ya existe un archivo con ese nombre.' }, 409, headers)
    }
    copied = true
  }

  if (!copied) {
    const put = await env.MEDIA.put(to.slice(1), bytes, {
      onlyIf: { etagDoesNotMatch: '*' },
      httpMetadata: {
        contentType: source.httpMetadata?.contentType ?? mimeForPath(from),
        cacheControl: source.httpMetadata?.cacheControl ?? CACHE_CONTROL,
      },
    })
    if (!put) return json({ error: 'Ya existe un archivo con ese nombre.' }, 409, headers)
  }

  if (references.length) {
    const rewrite = await (dependencies.rewrite ?? rewriteReferences)(from, to, env.FIREBASE_PROJECT_ID, token)
    if (rewrite.failed.length) {
      return json({
        error: `El archivo se copió, pero no se pudieron actualizar todos los usos. Inténtalo de nuevo.`,
        path: to,
        referencesUpdated: rewrite.updated.length,
        referencesFailed: rewrite.failed.length,
        retainedOriginal: true,
      }, 503, headers)
    }
    return json({
      path: to,
      referencesUpdated: rewrite.updated.length,
      retainedOriginal: true,
    }, 200, headers)
  }

  await env.MEDIA.delete(from.slice(1))
  return json({ path: to, referencesUpdated: 0, retainedOriginal: false }, 200, headers)
}

async function replaceAsset(
  request: Request,
  url: URL,
  env: Env,
  token: string,
  headers: HeadersInit,
  dependencies: {
    references?: typeof findReferences
    rewrite?: typeof rewriteReferences
  },
): Promise<Response> {
  const path = url.searchParams.get('path') ?? ''
  if (!validPath(path)) return json({ error: 'El archivo no es válido.' }, 400, headers)
  if (!await env.MEDIA.head(path.slice(1))) return json({ error: 'El archivo ya no existe.' }, 404, headers)

  const declared = request.headers.get('content-length')
  if (!request.body || (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES))) {
    return json({ error: 'El archivo supera los 10 MB.' }, 413, headers)
  }
  let body: Uint8Array
  try {
    body = await readUpload(request)
  } catch {
    return json({ error: 'El archivo supera los 10 MB.' }, 413, headers)
  }

  let prepared
  try {
    prepared = prepareReplacement(body, request.headers.get('content-type') ?? '', path)
  } catch {
    return json({ error: 'El archivo nuevo no coincide con el tipo del actual.' }, 400, headers)
  }

  const references = await (dependencies.references ?? findReferences)(path, env.FIREBASE_PROJECT_ID, token)
  let key = (await versionedStorageKey(path, prepared.extension, prepared.bytes)).slice(1)
  let copied = false
  if (await env.MEDIA.head(key)) {
    const existing = await env.MEDIA.get(key)
    if (existing) {
      const existingBytes = new Uint8Array(await existing.arrayBuffer())
      if (sameBytes(prepared.bytes, existingBytes)) copied = true
    }
    if (!copied) key = randomStorageKey(path, prepared.extension).slice(1)
  }
  if (!copied) {
    const put = await env.MEDIA.put(key, prepared.bytes, {
      onlyIf: { etagDoesNotMatch: '*' },
      httpMetadata: { contentType: prepared.type, cacheControl: CACHE_CONTROL },
    })
    if (!put) return json({ error: 'No se pudo guardar la nueva versión.' }, 409, headers)
  }

  const replacement = `/${key}`
  if (references.length) {
    const rewrite = await (dependencies.rewrite ?? rewriteReferences)(path, replacement, env.FIREBASE_PROJECT_ID, token)
    if (rewrite.failed.length) {
      return json({
        error: `Se creó la nueva versión, pero no se pudieron actualizar todos los usos. Inténtalo de nuevo.`,
        path: replacement,
        previousPath: path,
        referencesUpdated: rewrite.updated.length,
        referencesFailed: rewrite.failed.length,
        retainedOriginal: true,
      }, 503, headers)
    }
    return json({
      path: replacement,
      previousPath: path,
      referencesUpdated: rewrite.updated.length,
      retainedOriginal: true,
    }, 200, headers)
  }

  await env.MEDIA.delete(path.slice(1))
  return json({
    path: replacement,
    previousPath: path,
    referencesUpdated: 0,
    retainedOriginal: false,
  }, 200, headers)
}

export async function handleMediaRequest(
  request: Request,
  env: Env,
  dependencies: {
    authenticate?: typeof requireAdminToken
    references?: typeof findReferences
    rewrite?: typeof rewriteReferences
  } = {},
): Promise<Response> {
  const origin = request.headers.get('origin') ?? ''
  const headers = cors(origin, env)
  if (!headers) return json({ error: 'Origen no autorizado.' }, 403)
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  const url = new URL(request.url)
  const routes = ['/assets', '/assets/upload', '/assets/rename', '/assets/replace']
  if (!routes.includes(url.pathname)) return json({ error: 'Ruta desconocida.' }, 404, headers)

  let token: string
  try {
    token = await (dependencies.authenticate ?? requireAdminToken)(request, env.FIREBASE_PROJECT_ID)
  } catch {
    return json({ error: 'Inicia sesión con una cuenta administradora.' }, 401, headers)
  }

  try {
    if (request.method === 'GET' && url.pathname === '/assets') {
      return await listAssets(url, env, headers)
    }

    if (request.method === 'POST' && url.pathname === '/assets/upload') {
      return await uploadAsset(request, url, env, headers)
    }

    if (request.method === 'POST' && url.pathname === '/assets/rename') {
      return await renameAsset(request, env, token, headers, dependencies)
    }

    if (request.method === 'POST' && url.pathname === '/assets/replace') {
      return await replaceAsset(request, url, env, token, headers, dependencies)
    }

    if (request.method === 'POST' && url.pathname === '/assets') {
      const declared = request.headers.get('content-length')
      if (!request.body || (declared !== null && (!/^\d+$/.test(declared) || Number(declared) > MAX_BYTES))) {
        return json({ error: 'El archivo supera los 10 MB.' }, 413, headers)
      }
      let body: Uint8Array
      try {
        body = await readUpload(request)
      } catch {
        return json({ error: 'El archivo supera los 10 MB.' }, 413, headers)
      }
      let upload
      try {
        upload = prepareUpload(body, request.headers.get('content-type') ?? '', request.headers.get('x-media-scope') ?? '')
      } catch {
        return json({ error: 'Formato no válido. Usa PNG, JPG, WebP, AVIF, SVG o PDF.' }, 400, headers)
      }
      const result = await env.MEDIA.put(upload.key, upload.bytes, {
        onlyIf: { etagDoesNotMatch: '*' },
        httpMetadata: { contentType: upload.type, cacheControl: CACHE_CONTROL },
      })
      if (!result) return json({ error: 'No se pudo guardar el archivo.' }, 409, headers)
      return json({ path: `/${upload.key}` }, 201, headers)
    }

    if (request.method === 'DELETE' && url.pathname === '/assets') {
      const path = url.searchParams.get('path') ?? ''
      if (!validPath(path)) return json({ error: 'El archivo no es válido.' }, 400, headers)
      const references = await (dependencies.references ?? findReferences)(path, env.FIREBASE_PROJECT_ID, token)
      if (references.length) return json({ error: 'El archivo está en uso.', references: references.slice(0, 20) }, 409, headers)
      if (!await env.MEDIA.head(path.slice(1))) return json({ error: 'El archivo ya no existe.' }, 404, headers)
      await env.MEDIA.delete(path.slice(1))
      return json({ removed: path }, 200, headers)
    }

    return json({ error: 'Método no permitido.' }, 405, { ...headers, allow: 'GET, POST, DELETE, OPTIONS' })
  } catch (cause) {
    // Do not leak token, object metadata or Firestore payloads in error responses.
    return errorResponse(cause, headers)
  }
}

export default {
  fetch: handleMediaRequest,
}
