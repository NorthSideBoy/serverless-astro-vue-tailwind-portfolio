// Keep this response shape in sync with workers/publisher/state.ts. The fields
// are validated again when the response is parsed below.
export type PublishState = {
  fingerprint: string | null
  checkedAt: string | null
  lastBuildAt: string | null
  lastBuildId: string | null
  lastReason: string | null
}

export type PublishResult = {
  buildId: string
  alreadyExists: boolean
}

export type PublishStatus = {
  configured: boolean
  state: PublishState
  /** True when saved content differs from the fingerprint of the last build request. */
  pendingChanges: boolean | null
}

export class PublisherApiError extends Error {
  status: number

  constructor(message: string, status = 0) {
    super(message)
    this.name = 'PublisherApiError'
    this.status = status
  }
}

function endpoint(path: string): URL {
  const configured = String(import.meta.env.PUBLIC_PUBLISHER_API_URL ?? '').trim().replace(/\/+$/, '')
  if (!configured) {
    throw new PublisherApiError('La publicación desde el panel no está configurada. Revisa la configuración.')
  }
  const url = new URL(`${configured}${path}`)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new PublisherApiError('La conexión con el servicio de publicación no es segura.')
  }
  return url
}

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const { getFirebaseAuth } = await import('@/lib/firebase/client')
  const user = (await getFirebaseAuth()).currentUser
  if (!user) throw new PublisherApiError('Inicia sesión para publicar cambios.')

  const url = endpoint(path)
  const token = await user.getIdToken()

  let response: Response
  try {
    response = await fetch(url, {
      ...init,
      headers: { ...init.headers, authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: init.signal ?? AbortSignal.timeout(20_000),
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      throw new PublisherApiError('La publicación tardó demasiado. Inténtalo de nuevo.')
    }
    throw new PublisherApiError('No se pudo conectar con el servicio de publicación. Revisa la conexión.')
  }

  const data = await response.json().catch(() => null) as Record<string, unknown> | null
  if (!response.ok) {
    if (response.status === 401) {
      throw new PublisherApiError('La sesión ya no es válida. Vuelve a iniciar sesión.', response.status)
    }
    if (response.status === 429) {
      throw new PublisherApiError('Ya hay una publicación en curso. Espera un momento.', response.status)
    }
    if (response.status === 502 || response.status === 503) {
      throw new PublisherApiError('No se pudo iniciar la publicación. Revisa la configuración.', response.status)
    }
    throw new PublisherApiError(
      typeof data?.error === 'string' ? data.error : 'No se pudo solicitar la publicación.',
      response.status,
    )
  }
  return data as T
}

export async function publishNow(): Promise<PublishResult> {
  const data = await request<{ buildId?: unknown; alreadyExists?: unknown }>('/publish', { method: 'POST' })
  return {
    buildId: typeof data.buildId === 'string' ? data.buildId : '',
    alreadyExists: data.alreadyExists === true,
  }
}

export async function fetchPublishStatus(): Promise<PublishStatus> {
  const data = await request<{ configured?: unknown; state?: unknown; pendingChanges?: unknown }>('/publish/status', { method: 'GET' })
  const record = data.state && typeof data.state === 'object'
    ? data.state as Record<string, unknown>
    : {}
  return {
    configured: data.configured === true,
    state: {
      fingerprint: typeof record.fingerprint === 'string' ? record.fingerprint : null,
      checkedAt: typeof record.checkedAt === 'string' ? record.checkedAt : null,
      lastBuildAt: typeof record.lastBuildAt === 'string' ? record.lastBuildAt : null,
      lastBuildId: typeof record.lastBuildId === 'string' ? record.lastBuildId : null,
      lastReason: typeof record.lastReason === 'string' ? record.lastReason : null,
    },
    pendingChanges: typeof data.pendingChanges === 'boolean' ? data.pendingChanges : null,
  }
}
