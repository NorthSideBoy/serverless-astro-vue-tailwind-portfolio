import { adminUid, requireAdminToken } from './auth'
import { fetchAnalyticsTraffic, missingAnalyticsConfig } from './cloudflare'
import {
  isTrafficRange,
  type Env,
  type TrafficOverview,
  type TrafficRange,
} from './types'

export type { Env } from './types'

type Dependencies = {
  authenticate?: typeof requireAdminToken
  loadTraffic?: (env: Env, range: TrafficRange, now: Date) => Promise<TrafficOverview>
  now?: () => Date
}

function normalizeOrigin(value: string): string {
  try {
    return new URL(value).origin
  } catch {
    return ''
  }
}

function allowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => normalizeOrigin(origin.trim()))
    .filter(Boolean)
}

function originAllowed(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  return allowedOrigins(env).includes(normalizeOrigin(origin))
}

function corsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers({ 'cache-control': 'no-store' })
  const origin = request.headers.get('origin')
  if (origin && allowedOrigins(env).includes(normalizeOrigin(origin))) {
    headers.set('access-control-allow-origin', origin)
    headers.set('access-control-allow-methods', 'GET, OPTIONS')
    headers.set('access-control-allow-headers', 'authorization')
    headers.set('access-control-max-age', '600')
    headers.set('vary', 'Origin')
  }
  return headers
}

function json(body: unknown, status: number, request: Request, env: Env): Response {
  const headers = corsHeaders(request, env)
  headers.set('content-type', 'application/json; charset=utf-8')
  return new Response(JSON.stringify(body), { status, headers })
}

function audit(event: string, request: Request, details: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({
    event,
    method: request.method,
    path: new URL(request.url).pathname,
    ...details,
  }))
}

function pathOf(request: Request): string {
  const pathname = new URL(request.url).pathname
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
}

async function authenticate(request: Request, env: Env, deps: Dependencies): Promise<string> {
  return (deps.authenticate ?? requireAdminToken)(request, env.FIREBASE_PROJECT_ID)
}

export async function handleAnalyticsRequest(
  request: Request,
  env: Env,
  deps: Dependencies = {},
): Promise<Response> {
  const path = pathOf(request)
  const now = deps.now ?? (() => new Date())

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request, env) })
  }

  if (path === '/health' && request.method === 'GET') {
    return json({ ok: true, service: 'portfolio-analytics' }, 200, request, env)
  }

  if (path === '/analytics/traffic' && request.method === 'GET') {
    if (!originAllowed(request, env)) {
      return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403, request, env)
    }

    let token: string
    try {
      token = await authenticate(request, env, deps)
    } catch {
      return json({ error: 'UNAUTHORIZED' }, 401, request, env)
    }

    const rawRange = new URL(request.url).searchParams.get('range') ?? '30d'
    if (!isTrafficRange(rawRange)) {
      return json({ error: 'RANGE_INVALID' }, 400, request, env)
    }

    const missing = missingAnalyticsConfig(env)
    if (missing.length) {
      console.error(JSON.stringify({ event: 'analytics_config_missing', fields: missing }))
      return json({ error: 'ANALYTICS_NOT_CONFIGURED' }, 503, request, env)
    }

    let overview: TrafficOverview
    try {
      overview = await (deps.loadTraffic ?? fetchAnalyticsTraffic)(env, rawRange, now())
    } catch (cause) {
      console.error(JSON.stringify({
        event: 'analytics_upstream_failed',
        uid: adminUid(token),
        range: rawRange,
        message: cause instanceof Error ? cause.message : 'unknown',
      }))
      return json({ error: 'ANALYTICS_UPSTREAM_FAILED' }, 502, request, env)
    }

    audit('analytics_traffic', request, {
      uid: adminUid(token),
      range: rawRange,
    })
    return json(overview, 200, request, env)
  }

  return json({ error: 'NOT_FOUND' }, 404, request, env)
}

export default {
  fetch: (request: Request, env: Env) => handleAnalyticsRequest(request, env),
}
