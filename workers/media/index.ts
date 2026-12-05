import { adminUid, requireAdminToken } from './auth'
import {
  findReferences,
  rewriteReferences,
  scanReferences,
  type FirestoreDocument,
} from './references'
import {
  CACHE_CONTROL,
  CACHE_CONTROL_REVALIDATE,
  CACHE_CONTROL_TRASH,
  MAX_BYTES,
  MAX_TRASH_KEY_LENGTH,
  TRASH_PREFIX,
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
    httpMetadata?: { contentType?: string; cacheControl?: string; contentDisposition?: string }
    etag?: string
    size: number
  } | null>
  put(key: string, body: Uint8Array, options: {
    httpMetadata: { contentType: string; cacheControl: string; contentDisposition?: string }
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

type ReferenceResult = {
  references: string[]
  documents?: FirestoreDocument[]
}

type Dependencies = {
  authenticate?: typeof requireAdminToken
  references?: typeof findReferences
  scan?: typeof scanReferences
  rewrite?: typeof rewriteReferences
}

function json(body: unknown, status = 200, headers: HeadersInit = {}): Response {
  return Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } })
}

function audit(event: string, request: Request, details: Record<string, unknown> = {}): void {
  const entry = {
    event,
    method: request.method,
    path: new URL(request.url).pathname,
    ...details,
  }
  console.log(JSON.stringify(entry))
}

function auditError(request: Request, cause: unknown, details: Record<string, unknown> = {}): void {
  console.error(JSON.stringify({
    event: 'media_error',
    method: request.method,
    path: new URL(request.url).pathname,
    message: cause instanceof Error ? cause.message : String(cause),
    ...details,
  }))
}

async function scanForReferences(
  path: string,
  env: Env,
  token: string,
  dependencies: Dependencies,
): Promise<ReferenceResult> {
  if (dependencies.scan) return dependencies.scan(path, env.FIREBASE_PROJECT_ID, token)
  if (dependencies.references) {
    return {
      references: await dependencies.references(path, env.FIREBASE_PROJECT_ID, token),
    }
  }
  return scanReferences(path, env.FIREBASE_PROJECT_ID, token)
}

function validTrashKey(key: string): boolean {
  return key.startsWith(TRASH_PREFIX)
    && key.length < MAX_TRASH_KEY_LENGTH
    && !key.includes('..')
    && !key.includes('//')
}

function trashKeyFor(key: string): string {
  return `${TRASH_PREFIX}${crypto.randomUUID()}/${key}`
}

function originalKeyFromTrash(trashKey: string): string | null {
  if (!validTrashKey(trashKey)) return null
  const rest = trashKey.slice(TRASH_PREFIX.length)
  const separator = rest.indexOf('/')
  if (separator <= 0) return null
  const originalKey = rest.slice(separator + 1)
  return validPath(`/${originalKey}`) ? originalKey : null
}

function cors(origin: string, env: Env): Record<string, string> | null {
  const normalized = normalizeOrigin(origin)
  if (!normalized) return null
  const allowed = env.ALLOWED_ORIGINS
    .split(',')
    .map((value) => normalizeOrigin(value.trim()))
    .filter(Boolean)
  if (!allowed.includes(normalized)) return null
  return {
    'access-control-allow-origin': normalized,
    'access-control-allow-methods': 'GET, POST, DELETE, OPTIONS',
    'access-control-allow-headers': 'Authorization, Content-Type, X-Media-Scope',
    'access-control-max-age': '600',
    vary: 'Origin',
  }
}

function normalizeOrigin(value: string): string {
  if (!value) return ''
  try {
    return new URL(value).origin
  } catch {
    return ''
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

async function listTrash(url: URL, env: Env, headers: HeadersInit): Promise<Response> {
  const cursor = url.searchParams.get('cursor') ?? undefined
  if (cursor && cursor.length > 2048) return json({ error: 'No se pudo cargar la página.' }, 400, headers)
  const result = await env.MEDIA.list({
    prefix: TRASH_PREFIX,
    ...(cursor ? { cursor } : {}),
    limit: 48,
    include: ['httpMetadata'],
  })
  const items = result.objects.flatMap((object) => {
    const rest = object.key.slice(TRASH_PREFIX.length)
    const separator = rest.indexOf('/')
    if (separator <= 0) return []
    const originalPath = `/${rest.slice(separator + 1)}`
    if (!validPath(originalPath)) return []
    return [{
      trashKey: object.key,
      path: originalPath,
      size: object.size,
      uploaded: object.uploaded.toISOString(),
      type: object.httpMetadata?.contentType ?? '',
    }]
  })
  return json({ items, cursor: result.truncated ? result.cursor ?? null : null }, 200, headers)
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
    httpMetadata: {
      contentType: upload.type,
      cacheControl: upload.cacheControl,
      ...(upload.contentDisposition ? { contentDisposition: upload.contentDisposition } : {}),
    },
  })
  if (!result) return json({ error: 'Ya existe un archivo con ese nombre.' }, 409, headers)
  audit('media_upload', request, { key: upload.key, bytes: upload.bytes.length })
  return json({ path: `/${upload.key}` }, 201, headers)
}

async function legacyUploadAsset(
  request: Request,
  env: Env,
  headers: HeadersInit,
): Promise<Response> {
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
    httpMetadata: {
      contentType: upload.type,
      cacheControl: upload.cacheControl,
      ...(upload.contentDisposition ? { contentDisposition: upload.contentDisposition } : {}),
    },
  })
  if (!result) return json({ error: 'No se pudo guardar el archivo.' }, 409, headers)
  audit('media_upload', request, { key: upload.key, bytes: upload.bytes.length })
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
  dependencies: Dependencies,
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

  const scan = await scanForReferences(from, env, token, dependencies)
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
        cacheControl: CACHE_CONTROL_REVALIDATE,
        ...(source.httpMetadata?.contentDisposition
          ? { contentDisposition: source.httpMetadata.contentDisposition }
          : {}),
      },
    })
    if (!put) return json({ error: 'Ya existe un archivo con ese nombre.' }, 409, headers)
  }

  const rewrite = scan.references.length
    ? await (dependencies.rewrite ?? rewriteReferences)(
      from,
      to,
      env.FIREBASE_PROJECT_ID,
      token,
      undefined,
      scan.documents,
    )
    : { updated: [], failed: [] }

  audit('media_rename', request, {
    uid: adminUid(token),
    from,
    to,
    referencesUpdated: rewrite.updated.length,
    referencesFailed: rewrite.failed.length,
    retainedOriginal: true,
  })

  if (rewrite.failed.length) {
    return json({
      error: `El archivo se copió, pero no se pudieron actualizar todos los usos. Inténtalo de nuevo.`,
      path: to,
      referencesUpdated: rewrite.updated.length,
      referencesFailed: rewrite.failed.length,
      retainedOriginal: true,
    }, 503, headers)
  }

  // The previous key always stays until an operator deletes it after the next
  // static deployment. The old public HTML may still reference it.
  return json({
    path: to,
    referencesUpdated: rewrite.updated.length,
    retainedOriginal: true,
  }, 200, headers)
}

async function replaceAsset(
  request: Request,
  url: URL,
  env: Env,
  token: string,
  headers: HeadersInit,
  dependencies: Dependencies,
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

  const scan = await scanForReferences(path, env, token, dependencies)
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
      httpMetadata: {
        contentType: prepared.type,
        cacheControl: CACHE_CONTROL,
        ...(prepared.contentDisposition ? { contentDisposition: prepared.contentDisposition } : {}),
      },
    })
    if (!put) return json({ error: 'No se pudo guardar la nueva versión.' }, 409, headers)
  }

  const replacement = `/${key}`
  const rewrite = scan.references.length
    ? await (dependencies.rewrite ?? rewriteReferences)(
      path,
      replacement,
      env.FIREBASE_PROJECT_ID,
      token,
      undefined,
      scan.documents,
    )
    : { updated: [], failed: [] }

  audit('media_replace', request, {
    uid: adminUid(token),
    previousPath: path,
    path: replacement,
    referencesUpdated: rewrite.updated.length,
    referencesFailed: rewrite.failed.length,
    retainedOriginal: true,
  })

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

  // Keep the previous key until the next static deployment has been published.
  return json({
    path: replacement,
    previousPath: path,
    referencesUpdated: rewrite.updated.length,
    retainedOriginal: true,
  }, 200, headers)
}

async function trashAsset(
  request: Request,
  url: URL,
  env: Env,
  token: string,
  headers: HeadersInit,
  dependencies: Dependencies,
): Promise<Response> {
  const path = url.searchParams.get('path') ?? ''
  if (!validPath(path)) return json({ error: 'El archivo no es válido.' }, 400, headers)
  const scan = await scanForReferences(path, env, token, dependencies)
  if (scan.references.length) {
    return json({
      error: 'El archivo está en uso.',
      references: scan.references.slice(0, 20),
    }, 409, headers)
  }
  if (!await env.MEDIA.head(path.slice(1))) return json({ error: 'El archivo ya no existe.' }, 404, headers)

  const source = await env.MEDIA.get(path.slice(1))
  if (!source) return json({ error: 'El archivo ya no existe.' }, 404, headers)
  const bytes = new Uint8Array(await source.arrayBuffer())
  const trashKey = trashKeyFor(path.slice(1))
  const put = await env.MEDIA.put(trashKey, bytes, {
    onlyIf: { etagDoesNotMatch: '*' },
    httpMetadata: {
      contentType: source.httpMetadata?.contentType ?? mimeForPath(path),
      cacheControl: CACHE_CONTROL_TRASH,
      ...(source.httpMetadata?.contentDisposition
        ? { contentDisposition: source.httpMetadata.contentDisposition }
        : {}),
    },
  })
  if (!put) return json({ error: 'No se pudo mover el archivo a la papelera.' }, 503, headers)
  await env.MEDIA.delete(path.slice(1))

  audit('media_trash', request, { uid: adminUid(token), path, trashKey })
  return json({ removed: path, trashKey, recoverable: true }, 200, headers)
}

async function restoreAsset(
  request: Request,
  env: Env,
  token: string,
  headers: HeadersInit,
): Promise<Response> {
  let body: Record<string, unknown>
  try {
    body = await readJson(request)
  } catch {
    return json({ error: 'No se pudo leer la operación.' }, 400, headers)
  }
  const trashKey = typeof body.trashKey === 'string' ? body.trashKey : ''
  const originalKey = originalKeyFromTrash(trashKey)
  if (!originalKey) return json({ error: 'La papelera no es válida.' }, 400, headers)
  if (await env.MEDIA.head(originalKey)) {
    return json({ error: 'La ruta original ya está ocupada.' }, 409, headers)
  }

  const source = await env.MEDIA.get(trashKey)
  if (!source) return json({ error: 'El archivo ya no está en la papelera.' }, 404, headers)
  const bytes = new Uint8Array(await source.arrayBuffer())
  const put = await env.MEDIA.put(originalKey, bytes, {
    onlyIf: { etagDoesNotMatch: '*' },
    httpMetadata: {
      contentType: source.httpMetadata?.contentType ?? mimeForPath(`/${originalKey}`),
      cacheControl: CACHE_CONTROL_REVALIDATE,
      ...(source.httpMetadata?.contentDisposition
        ? { contentDisposition: source.httpMetadata.contentDisposition }
        : {}),
    },
  })
  if (!put) return json({ error: 'No se pudo restaurar el archivo.' }, 409, headers)
  await env.MEDIA.delete(trashKey)

  audit('media_restore', request, { uid: adminUid(token), trashKey, path: `/${originalKey}` })
  return json({ restored: `/${originalKey}` }, 200, headers)
}

async function discardAsset(
  request: Request,
  env: Env,
  token: string,
  headers: HeadersInit,
): Promise<Response> {
  let body: Record<string, unknown>
  try {
    body = await readJson(request)
  } catch {
    return json({ error: 'No se pudo leer la operación.' }, 400, headers)
  }
  const trashKey = typeof body.trashKey === 'string' ? body.trashKey : ''
  if (!originalKeyFromTrash(trashKey)) {
    return json({ error: 'La papelera no es válida.' }, 400, headers)
  }

  // R2 delete is idempotent: if the 30-day lifecycle already removed it, the
  // desired end state is still satisfied.
  await env.MEDIA.delete(trashKey)
  audit('media_discard', request, { uid: adminUid(token), trashKey })
  return json({ discarded: trashKey }, 200, headers)
}

export async function handleMediaRequest(
  request: Request,
  env: Env,
  dependencies: Dependencies = {},
): Promise<Response> {
  const origin = request.headers.get('origin') ?? ''
  const headers = cors(origin, env)
  if (!headers) {
    audit('media_origin_denied', request, { origin })
    return json({ error: 'Origen no autorizado.' }, 403)
  }
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers })
  const url = new URL(request.url)
  const routes = ['/assets', '/assets/upload', '/assets/rename', '/assets/replace', '/assets/restore', '/assets/discard']
  if (!routes.includes(url.pathname)) return json({ error: 'Ruta desconocida.' }, 404, headers)

  let token: string
  try {
    token = await (dependencies.authenticate ?? requireAdminToken)(request, env.FIREBASE_PROJECT_ID)
  } catch {
    audit('media_auth_failed', request, { origin })
    return json({ error: 'Inicia sesión con una cuenta administradora.' }, 401, headers)
  }

  const started = Date.now()
  let response: Response
  try {
    if (request.method === 'GET' && url.pathname === '/assets') {
      response = url.searchParams.get('trash') === '1'
        ? await listTrash(url, env, headers)
        : await listAssets(url, env, headers)
    } else if (request.method === 'POST' && url.pathname === '/assets/upload') {
      response = await uploadAsset(request, url, env, headers)
    } else if (request.method === 'POST' && url.pathname === '/assets/rename') {
      response = await renameAsset(request, env, token, headers, dependencies)
    } else if (request.method === 'POST' && url.pathname === '/assets/replace') {
      response = await replaceAsset(request, url, env, token, headers, dependencies)
    } else if (request.method === 'POST' && url.pathname === '/assets/restore') {
      response = await restoreAsset(request, env, token, headers)
    } else if (request.method === 'POST' && url.pathname === '/assets/discard') {
      response = await discardAsset(request, env, token, headers)
    } else if (request.method === 'POST' && url.pathname === '/assets') {
      response = await legacyUploadAsset(request, env, headers)
    } else if (request.method === 'DELETE' && url.pathname === '/assets') {
      response = await trashAsset(request, url, env, token, headers, dependencies)
    } else {
      response = json({ error: 'Método no permitido.' }, 405, { ...headers, allow: 'GET, POST, DELETE, OPTIONS' })
    }
  } catch (cause) {
    auditError(request, cause, { uid: adminUid(token) })
    // Do not leak token, object metadata or Firestore payloads in error responses.
    response = errorResponse(cause, headers)
  }

  audit('media_request', request, {
    uid: adminUid(token),
    status: response.status,
    ms: Date.now() - started,
  })
  return response
}

export default {
  fetch(request: Request, env: Env): Promise<Response> {
    return handleMediaRequest(request, env)
  },
}
