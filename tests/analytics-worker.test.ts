import { describe, expect, it, vi } from 'vitest'
import {
  RANGE_DAYS,
  TRAFFIC_QUERY,
  fetchAnalyticsTraffic,
  missingAnalyticsConfig,
  normalizeTrafficAccount,
  trafficDateRange,
} from '../workers/analytics/cloudflare'
import { handleAnalyticsRequest } from '../workers/analytics/index'
import type { Env, TrafficOverview } from '../workers/analytics/types'

const origin = 'https://portfolio.example.test'
const now = new Date('2026-12-23T16:40:00.000Z')

function makeEnv(overrides: Partial<Env> = {}): Env {
  return {
    FIREBASE_PROJECT_ID: 'portfolio-fixture',
    ALLOWED_ORIGINS: `${origin},https://www.portfolio.example.test`,
    CF_ACCOUNT_ID: '28afac4b535ade45a2907db5271ecae3',
    CF_SITE_TAG: '3b1b4c3579e342b0b2b0faec3f2358c1',
    CF_SITE_HOST: 'northsideboy.dev',
    CF_ANALYTICS_API_TOKEN: 'cf-analytics-secret-token',
    ...overrides,
  }
}

function overviewFixture(): TrafficOverview {
  return {
    ok: true,
    range: '30d',
    generatedAt: now.toISOString(),
    totals: { pageViews: 2, visits: 2 },
    series: [{ date: '2026-12-23', pageViews: 2, visits: 2 }],
    topPages: [{ path: '/', pageViews: 2, visits: 2, share: 1 }],
    referrers: [{ host: '', visits: 2, share: 1 }],
    countries: [{ key: 'VE', pageViews: 2, visits: 2, share: 1 }],
    devices: [{ key: 'mobile', pageViews: 2, visits: 2, share: 1 }],
    browsers: [{ key: 'ChromeMobile', pageViews: 2, visits: 2, share: 1 }],
    edge: {
      requests: 4,
      bytes: 2048,
      errorRequests: 1,
      errorShare: 0.25,
      verifiedBotRequests: 1,
      verifiedBotShare: 0.25,
      statuses: [{ status: 200, requests: 3, share: 0.75 }],
    },
  }
}

function request(
  method = 'GET',
  path = '/analytics/traffic?range=30d',
  options: { origin?: string | null; authorization?: string | null } = {},
): Request {
  const headers: HeadersInit = {}
  const requestOrigin = options.origin === undefined ? origin : options.origin
  const authorization = options.authorization === undefined ? 'Bearer verified-admin-token' : options.authorization
  if (requestOrigin) headers.origin = requestOrigin
  if (authorization) headers.authorization = authorization
  return new Request(`https://analytics.example.test${path}`, { method, headers })
}

describe('analytics Worker HTTP boundary', () => {
  it('exposes a health endpoint without authentication', async () => {
    const response = await handleAnalyticsRequest(request('GET', '/health', { authorization: null }), makeEnv())
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, service: 'portfolio-analytics' })
  })

  it('answers CORS preflight for an allowed origin', async () => {
    const response = await handleAnalyticsRequest(
      request('OPTIONS', '/analytics/traffic', { authorization: null }),
      makeEnv(),
    )
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(origin)
    expect(response.headers.get('access-control-allow-methods')).toContain('GET')
  })

  it('allows an explicitly configured localhost CMS origin', async () => {
    const localOrigin = 'http://localhost:4321'
    const response = await handleAnalyticsRequest(
      request('OPTIONS', '/analytics/traffic', { origin: localOrigin, authorization: null }),
      makeEnv({ ALLOWED_ORIGINS: `${localOrigin},${origin}` }),
    )
    expect(response.status).toBe(204)
    expect(response.headers.get('access-control-allow-origin')).toBe(localOrigin)
  })

  it('rejects foreign origins and unauthenticated requests before querying Cloudflare', async () => {
    const loadTraffic = vi.fn(async () => overviewFixture())
    const foreign = await handleAnalyticsRequest(
      request('GET', '/analytics/traffic?range=7d', { origin: 'https://other.test' }),
      makeEnv(),
      { loadTraffic },
    )
    expect(foreign.status).toBe(403)
    expect(await foreign.json()).toEqual({ error: 'ORIGIN_NOT_ALLOWED' })
    expect(loadTraffic).not.toHaveBeenCalled()

    const denied = await handleAnalyticsRequest(request(), makeEnv(), {
      loadTraffic,
      authenticate: async () => { throw new Error('UNAUTHORIZED') },
    })
    expect(denied.status).toBe(401)
    expect(await denied.json()).toEqual({ error: 'UNAUTHORIZED' })
    expect(loadTraffic).not.toHaveBeenCalled()
  })

  it('validates the range and configuration before calling the analytics loader', async () => {
    const loadTraffic = vi.fn(async () => overviewFixture())
    const badRange = await handleAnalyticsRequest(
      request('GET', '/analytics/traffic?range=1y'),
      makeEnv(),
      { loadTraffic, authenticate: async () => 'token' },
    )
    expect(badRange.status).toBe(400)
    expect(await badRange.json()).toEqual({ error: 'RANGE_INVALID' })

    const missing = await handleAnalyticsRequest(
      request(),
      makeEnv({ CF_ANALYTICS_API_TOKEN: '' }),
      { loadTraffic, authenticate: async () => 'token' },
    )
    expect(missing.status).toBe(503)
    expect(await missing.json()).toEqual({ error: 'ANALYTICS_NOT_CONFIGURED' })
    expect(loadTraffic).not.toHaveBeenCalled()
  })

  it('returns normalized traffic with no-store headers and CORS', async () => {
    const loadTraffic = vi.fn(async () => overviewFixture())
    const response = await handleAnalyticsRequest(request('GET', '/analytics/traffic?range=7d'), makeEnv(), {
      loadTraffic,
      authenticate: async () => 'token',
      now: () => now,
    })
    expect(loadTraffic).toHaveBeenCalledWith(expect.anything(), '7d', now)
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(response.headers.get('access-control-allow-origin')).toBe(origin)
    const body = await response.json()
    expect(body.ok).toBe(true)
    expect(body.totals.pageViews).toBe(2)
    expect(JSON.stringify(body)).not.toContain('cf-analytics-secret-token')
  })

  it('maps upstream failures to a generic 502 without leaking details', async () => {
    const response = await handleAnalyticsRequest(request(), makeEnv(), {
      loadTraffic: async () => { throw new Error('UPSTREAM_HTTP_500 secret-detail') },
      authenticate: async () => 'token',
    })
    expect(response.status).toBe(502)
    const body = await response.json()
    expect(body).toEqual({ error: 'ANALYTICS_UPSTREAM_FAILED' })
    expect(JSON.stringify(body)).not.toContain('secret-detail')
  })
})

describe('analytics traffic aggregation', () => {
  it('computes inclusive UTC date ranges for each supported range', () => {
    expect(trafficDateRange('7d', now)).toEqual({
      start: '2026-12-17',
      end: '2026-12-23',
      dates: ['2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'],
    })
    expect(RANGE_DAYS).toEqual({ '7d': 7, '30d': 30, '90d': 90 })
    const ninety = trafficDateRange('90d', now)
    expect(ninety.start).toBe('2026-09-25')
    expect(ninety.dates).toHaveLength(90)
    expect(ninety.dates.at(0)).toBe('2026-09-25')
    expect(ninety.dates.at(-1)).toBe('2026-12-23')
  })

  it('normalizes GraphQL groups into traffic rows, filling missing days', () => {
    const rawAccount = {
      rumTotals: [{ count: 10, sum: { visits: 8 } }],
      rumSeries: [
        { count: 6, sum: { visits: 5 }, dimensions: { date: '2026-12-20' } },
        { count: 4, sum: { visits: 3 }, dimensions: { date: '2026-12-23' } },
      ],
      topPages: [
        { count: 6, sum: { visits: 5 }, dimensions: { requestPath: '/' } },
        { count: 4, sum: { visits: 3 }, dimensions: { requestPath: '/blog/' } },
        { count: 0, sum: { visits: 0 }, dimensions: { requestPath: '/hidden/' } },
      ],
      referrers: [
        { count: 4, sum: { visits: 4 }, dimensions: { refererHost: '' } },
        { count: 2, sum: { visits: 2 }, dimensions: { refererHost: 'www.google.com' } },
        { count: 4, sum: { visits: 2 }, dimensions: { refererHost: 'northsideboy.dev' } },
        { count: 1, sum: { visits: 0 }, dimensions: { refererHost: 'www.northsideboy.dev' } },
      ],
      countries: [{ count: 7, sum: { visits: 5 }, dimensions: { countryName: 'VE' } }],
      devices: [{ count: 10, sum: { visits: 8 }, dimensions: { deviceType: 'mobile' } }],
      browsers: [{ count: 10, sum: { visits: 8 }, dimensions: { userAgentBrowser: 'ChromeMobile' } }],
      edgeTotals: [{ count: 100, sum: { edgeResponseBytes: 1024 } }],
      edgeErrors: [{ count: 25 }],
      edgeBots: [{ count: 10 }],
      edgeStatuses: [
        { count: 75, dimensions: { edgeResponseStatus: 200 } },
        { count: 20, dimensions: { edgeResponseStatus: 404 } },
        { count: 5, dimensions: { edgeResponseStatus: 500 } },
      ],
    }

    const result = normalizeTrafficAccount(rawAccount, { range: '7d', env: makeEnv(), now })
    expect(result.totals).toEqual({ pageViews: 10, visits: 8 })
    expect(result.series).toHaveLength(7)
    expect(result.series[0]).toEqual({ date: '2026-12-17', pageViews: 0, visits: 0 })
    expect(result.series[3]).toEqual({ date: '2026-12-20', pageViews: 6, visits: 5 })
    expect(result.series[6]).toEqual({ date: '2026-12-23', pageViews: 4, visits: 3 })
    expect(result.topPages).toEqual([
      { path: '/', pageViews: 6, visits: 5, share: 0.6 },
      { path: '/blog/', pageViews: 4, visits: 3, share: 0.4 },
    ])
    expect(result.referrers).toEqual([
      { host: '', visits: 4, share: 0.5 },
      { host: 'www.google.com', visits: 2, share: 0.25 },
    ])
    expect(result.countries[0]).toMatchObject({ key: 'VE', pageViews: 7, visits: 5, share: 0.7 })
    expect(result.devices[0]).toMatchObject({ key: 'mobile', pageViews: 10, share: 1 })
    expect(result.browsers[0]).toMatchObject({ key: 'ChromeMobile', pageViews: 10, share: 1 })
    expect(result.edge).toEqual({
      requests: 100,
      bytes: 1024,
      errorRequests: 25,
      errorShare: 0.25,
      verifiedBotRequests: 10,
      verifiedBotShare: 0.1,
      statuses: [
        { status: 200, requests: 75, share: 0.75 },
        { status: 404, requests: 20, share: 0.2 },
        { status: 500, requests: 5, share: 0.05 },
      ],
    })
  })

  it('returns a zero-filled overview for an empty account', () => {
    const result = normalizeTrafficAccount({}, { range: '30d', env: makeEnv(), now })
    expect(result.totals).toEqual({ pageViews: 0, visits: 0 })
    expect(result.series).toHaveLength(30)
    expect(result.series.every((point) => point.pageViews === 0 && point.visits === 0)).toBe(true)
    expect(result.topPages).toEqual([])
    expect(result.edge).toEqual({
      requests: 0,
      bytes: 0,
      errorRequests: 0,
      errorShare: 0,
      verifiedBotRequests: 0,
      verifiedBotShare: 0,
      statuses: [],
    })
  })

  it('queries Cloudflare GraphQL with the site tag, host and admin exclusions', async () => {
    expect(TRAFFIC_QUERY).toContain('requestPath_notlike: "/admin%"')
    expect(TRAFFIC_QUERY).toContain('requestPath_notlike: "/cdn-cgi%"')
    expect(TRAFFIC_QUERY).toContain('clientRequestPath_notlike: "/admin%"')
    expect(TRAFFIC_QUERY).toContain('clientRequestPath_notlike: "/cdn-cgi%"')
    expect(TRAFFIC_QUERY).toContain('bot: 0')
    expect(TRAFFIC_QUERY).toContain('sum { visits }')
    expect(TRAFFIC_QUERY).toContain('verifiedBotCategory_neq')
    const rawAccount = { rumTotals: [{ count: 1, sum: { visits: 1 } }] }
    const fetcher = vi.fn(async () => new Response(JSON.stringify({
      data: { viewer: { accounts: [rawAccount] } },
      errors: null,
    }), { status: 200, headers: { 'content-type': 'application/json' } }))

    const result = await fetchAnalyticsTraffic(makeEnv(), '7d', now, fetcher as unknown as typeof fetch)
    expect(fetcher).toHaveBeenCalledTimes(1)
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toBe('https://api.cloudflare.com/client/v4/graphql')
    expect(init.method).toBe('POST')
    expect((init.headers as Record<string, string>).authorization).toBe('Bearer cf-analytics-secret-token')
    const body = JSON.parse(String(init.body))
    expect(body.variables).toEqual({
      acct: makeEnv().CF_ACCOUNT_ID,
      start: '2026-12-17',
      end: '2026-12-23',
      siteTag: makeEnv().CF_SITE_TAG,
      host: 'northsideboy.dev',
    })
    expect(result.totals).toEqual({ pageViews: 1, visits: 1 })
  })

  it('fails closed on HTTP errors, GraphQL errors and empty payloads', async () => {
    const httpError = vi.fn(async () => new Response('upstream', { status: 500 }))
    await expect(fetchAnalyticsTraffic(makeEnv(), '7d', now, httpError as unknown as typeof fetch))
      .rejects.toThrow('UPSTREAM_HTTP_500')

    const gqlError = vi.fn(async () => new Response(JSON.stringify({ data: null, errors: [{ message: 'denied' }] }), { status: 200 }))
    await expect(fetchAnalyticsTraffic(makeEnv(), '7d', now, gqlError as unknown as typeof fetch))
      .rejects.toThrow('UPSTREAM_GRAPHQL')

    const empty = vi.fn(async () => new Response(JSON.stringify({ data: { viewer: { accounts: [] } } }), { status: 200 }))
    await expect(fetchAnalyticsTraffic(makeEnv(), '7d', now, empty as unknown as typeof fetch))
      .rejects.toThrow('UPSTREAM_EMPTY')

    const offline = vi.fn(async () => { throw new TypeError('network down') })
    await expect(fetchAnalyticsTraffic(makeEnv(), '7d', now, offline as unknown as typeof fetch))
      .rejects.toThrow('UPSTREAM_UNAVAILABLE')
  })

  it('reports every missing analytics configuration field', () => {
    expect(missingAnalyticsConfig(makeEnv())).toEqual([])
    expect(missingAnalyticsConfig({})).toEqual([
      'FIREBASE_PROJECT_ID',
      'CF_ACCOUNT_ID',
      'CF_SITE_TAG',
      'CF_ANALYTICS_API_TOKEN',
    ])
  })
})
