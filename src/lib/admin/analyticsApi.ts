// Keep these response types in sync with workers/analytics/types.ts. The
// payload is validated again below before it reaches the admin charts.

export type TrafficRange = '7d' | '30d' | '90d'

export type TrafficSeriesPoint = {
  date: string
  pageViews: number
  visits: number
}

export type TrafficPageRow = {
  path: string
  pageViews: number
  visits: number
  share: number
}

export type TrafficReferrerRow = {
  host: string
  visits: number
  share: number
}

export type TrafficBreakdownRow = {
  key: string
  pageViews: number
  visits: number
  share: number
}

export type TrafficStatusRow = {
  status: number
  requests: number
  share: number
}

export type TrafficOverview = {
  ok: true
  range: TrafficRange
  generatedAt: string
  totals: {
    pageViews: number
    visits: number
  }
  series: TrafficSeriesPoint[]
  topPages: TrafficPageRow[]
  referrers: TrafficReferrerRow[]
  countries: TrafficBreakdownRow[]
  devices: TrafficBreakdownRow[]
  browsers: TrafficBreakdownRow[]
  edge: {
    requests: number
    bytes: number
    errorRequests: number
    errorShare: number
    verifiedBotRequests: number
    verifiedBotShare: number
    statuses: TrafficStatusRow[]
  }
}

export class AnalyticsApiError extends Error {
  status: number
  code: string

  constructor(message: string, status = 0, code = 'ANALYTICS_API_ERROR') {
    super(message)
    this.name = 'AnalyticsApiError'
    this.status = status
    this.code = code
  }
}

function validRange(value: unknown): value is TrafficRange {
  return value === '7d' || value === '30d' || value === '90d'
}

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {}
}

function integer(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0
}

function share(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? Math.min(1, Math.max(0, parsed)) : 0
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) {
    throw new AnalyticsApiError('El servicio de tráfico devolvió una respuesta no válida.', 0, 'INVALID_RESPONSE')
  }
  return value
}

export function normalizeTrafficOverview(payload: unknown, fallbackRange: TrafficRange): TrafficOverview {
  const data = record(payload)
  if (data.ok !== true) {
    throw new AnalyticsApiError('El servicio de tráfico devolvió una respuesta no válida.', 0, 'INVALID_RESPONSE')
  }
  const totals = record(data.totals)
  const edge = record(data.edge)
  const range = validRange(data.range) ? data.range : fallbackRange
  const series = list(data.series).map((entry) => {
    const row = record(entry)
    return {
      date: text(row.date),
      pageViews: integer(row.pageViews),
      visits: integer(row.visits),
    }
  }).filter((entry) => entry.date)
  const topPages = list(data.topPages).map((entry) => {
    const row = record(entry)
    return {
      path: text(row.path) || '/',
      pageViews: integer(row.pageViews),
      visits: integer(row.visits),
      share: share(row.share),
    }
  })
  const referrers = list(data.referrers).map((entry) => {
    const row = record(entry)
    return {
      host: text(row.host),
      visits: integer(row.visits),
      share: share(row.share),
    }
  })
  const breakdown = (value: unknown) => list(value).map((entry) => {
    const row = record(entry)
    return {
      key: text(row.key),
      pageViews: integer(row.pageViews),
      visits: integer(row.visits),
      share: share(row.share),
    }
  }).filter((entry) => entry.key)
  const statuses = list(edge.statuses).map((entry) => {
    const row = record(entry)
    return {
      status: integer(row.status),
      requests: integer(row.requests),
      share: share(row.share),
    }
  }).filter((entry) => entry.status > 0)

  return {
    ok: true,
    range,
    generatedAt: text(data.generatedAt),
    totals: {
      pageViews: integer(totals.pageViews),
      visits: integer(totals.visits),
    },
    series,
    topPages,
    referrers,
    countries: breakdown(data.countries),
    devices: breakdown(data.devices),
    browsers: breakdown(data.browsers),
    edge: {
      requests: integer(edge.requests),
      bytes: integer(edge.bytes),
      errorRequests: integer(edge.errorRequests),
      errorShare: share(edge.errorShare),
      verifiedBotRequests: integer(edge.verifiedBotRequests),
      verifiedBotShare: share(edge.verifiedBotShare),
      statuses,
    },
  }
}

function endpoint(range: TrafficRange): URL {
  const configured = String(import.meta.env.PUBLIC_ANALYTICS_API_URL ?? '').trim().replace(/\/+$/, '')
  if (!configured) {
    throw new AnalyticsApiError(
      'La medición de tráfico no está configurada. Revisa la configuración del panel.',
      0,
      'CONFIG_MISSING',
    )
  }
  const url = new URL(`${configured}/analytics/traffic`)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && url.hostname === 'localhost')) {
    throw new AnalyticsApiError('La conexión con el servicio de tráfico no es segura.', 0, 'CONFIG_INVALID')
  }
  url.searchParams.set('range', range)
  return url
}

function responseError(status: number, code: string): AnalyticsApiError {
  if (status === 401) {
    return new AnalyticsApiError('La sesión ya no es válida. Vuelve a iniciar sesión.', status, code || 'UNAUTHORIZED')
  }
  if (status === 503) {
    return new AnalyticsApiError('El servicio de tráfico aún no está configurado.', status, code || 'ANALYTICS_NOT_CONFIGURED')
  }
  if (status === 502) {
    return new AnalyticsApiError('El servicio de tráfico no respondió. Inténtalo de nuevo.', status, code || 'ANALYTICS_UPSTREAM_FAILED')
  }
  if (status === 403) {
    return new AnalyticsApiError('El panel no está autorizado para consultar el tráfico.', status, code || 'ORIGIN_NOT_ALLOWED')
  }
  return new AnalyticsApiError('No se pudo consultar el tráfico del sitio.', status, code || 'ANALYTICS_API_ERROR')
}

export async function fetchTraffic(range: TrafficRange, signal?: AbortSignal): Promise<TrafficOverview> {
  const url = endpoint(range)
  const { getFirebaseAuth } = await import('@/lib/firebase/client')
  const user = (await getFirebaseAuth()).currentUser
  if (!user) {
    throw new AnalyticsApiError('Inicia sesión para ver el tráfico del sitio.', 401, 'UNAUTHORIZED')
  }
  const token = await user.getIdToken()

  let response: Response
  try {
    response = await fetch(url, {
      method: 'GET',
      headers: { authorization: `Bearer ${token}` },
      cache: 'no-store',
      signal: signal ?? AbortSignal.timeout(20_000),
    })
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      if (signal?.aborted) throw cause
      throw new AnalyticsApiError('La consulta de tráfico tardó demasiado. Inténtalo de nuevo.', 0, 'TIMEOUT')
    }
    if (cause instanceof DOMException && cause.name === 'TimeoutError') {
      throw new AnalyticsApiError('La consulta de tráfico tardó demasiado. Inténtalo de nuevo.', 0, 'TIMEOUT')
    }
    throw new AnalyticsApiError('No se pudo conectar con el servicio de tráfico. Revisa la conexión.', 0, 'NETWORK')
  }

  const data = await response.json().catch(() => null) as Record<string, unknown> | null
  if (!response.ok) {
    const code = typeof data?.error === 'string' ? data.error : ''
    throw responseError(response.status, code)
  }
  return normalizeTrafficOverview(data, range)
}
