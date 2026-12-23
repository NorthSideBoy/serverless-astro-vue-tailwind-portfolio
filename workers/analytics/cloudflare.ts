import type {
  Env,
  TrafficBreakdownRow,
  TrafficOverview,
  TrafficPageRow,
  TrafficRange,
  TrafficReferrerRow,
  TrafficSeriesPoint,
  TrafficStatusRow,
} from './types'

const GRAPHQL_ENDPOINT = 'https://api.cloudflare.com/client/v4/graphql'
const UPSTREAM_TIMEOUT_MS = 15_000
const TOP_PAGE_LIMIT = 8
const SOURCE_LIMIT = 8
const AUDIENCE_LIMIT = 6
const STATUS_LIMIT = 8

export const TRAFFIC_QUERY = `
query Traffic($acct: String!, $start: Date!, $end: Date!, $siteTag: String!, $host: String!) {
  viewer {
    accounts(filter: { accountTag: $acct }) {
      rumTotals: rumPageloadEventsAdaptiveGroups(
        limit: 1
        filter: { siteTag: $siteTag, date_geq: $start, date_leq: $end, bot: 0, AND: [{ requestPath_notlike: "/admin%" }, { requestPath_notlike: "/cdn-cgi%" }] }
      ) { count sum { visits } }
      rumSeries: rumPageloadEventsAdaptiveGroups(
        limit: 100
        orderBy: [date_ASC]
        filter: { siteTag: $siteTag, date_geq: $start, date_leq: $end, bot: 0, AND: [{ requestPath_notlike: "/admin%" }, { requestPath_notlike: "/cdn-cgi%" }] }
      ) { count sum { visits } dimensions { date } }
      topPages: rumPageloadEventsAdaptiveGroups(
        limit: 10
        orderBy: [count_DESC]
        filter: { siteTag: $siteTag, date_geq: $start, date_leq: $end, bot: 0, AND: [{ requestPath_notlike: "/admin%" }, { requestPath_notlike: "/cdn-cgi%" }] }
      ) { count sum { visits } dimensions { requestPath } }
      referrers: rumPageloadEventsAdaptiveGroups(
        limit: 15
        orderBy: [count_DESC]
        filter: { siteTag: $siteTag, date_geq: $start, date_leq: $end, bot: 0, AND: [{ requestPath_notlike: "/admin%" }, { requestPath_notlike: "/cdn-cgi%" }] }
      ) { count sum { visits } dimensions { refererHost } }
      countries: rumPageloadEventsAdaptiveGroups(
        limit: 10
        orderBy: [count_DESC]
        filter: { siteTag: $siteTag, date_geq: $start, date_leq: $end, bot: 0, AND: [{ requestPath_notlike: "/admin%" }, { requestPath_notlike: "/cdn-cgi%" }] }
      ) { count sum { visits } dimensions { countryName } }
      devices: rumPageloadEventsAdaptiveGroups(
        limit: 10
        orderBy: [count_DESC]
        filter: { siteTag: $siteTag, date_geq: $start, date_leq: $end, bot: 0, AND: [{ requestPath_notlike: "/admin%" }, { requestPath_notlike: "/cdn-cgi%" }] }
      ) { count sum { visits } dimensions { deviceType } }
      browsers: rumPageloadEventsAdaptiveGroups(
        limit: 10
        orderBy: [count_DESC]
        filter: { siteTag: $siteTag, date_geq: $start, date_leq: $end, bot: 0, AND: [{ requestPath_notlike: "/admin%" }, { requestPath_notlike: "/cdn-cgi%" }] }
      ) { count sum { visits } dimensions { userAgentBrowser } }
      edgeTotals: httpRequestsAdaptiveGroups(
        limit: 1
        filter: { date_geq: $start, date_leq: $end, clientRequestHttpHost: $host, AND: [{ clientRequestPath_notlike: "/admin%" }, { clientRequestPath_notlike: "/cdn-cgi%" }] }
      ) { count sum { edgeResponseBytes } }
      edgeErrors: httpRequestsAdaptiveGroups(
        limit: 1
        filter: { date_geq: $start, date_leq: $end, clientRequestHttpHost: $host, edgeResponseStatus_geq: 400, AND: [{ clientRequestPath_notlike: "/admin%" }, { clientRequestPath_notlike: "/cdn-cgi%" }] }
      ) { count }
      edgeBots: httpRequestsAdaptiveGroups(
        limit: 1
        filter: { date_geq: $start, date_leq: $end, clientRequestHttpHost: $host, verifiedBotCategory_neq: "", AND: [{ clientRequestPath_notlike: "/admin%" }, { clientRequestPath_notlike: "/cdn-cgi%" }] }
      ) { count }
      edgeStatuses: httpRequestsAdaptiveGroups(
        limit: 8
        orderBy: [count_DESC]
        filter: { date_geq: $start, date_leq: $end, clientRequestHttpHost: $host, AND: [{ clientRequestPath_notlike: "/admin%" }, { clientRequestPath_notlike: "/cdn-cgi%" }] }
      ) { count dimensions { edgeResponseStatus } }
    }
  }
}`

export const RANGE_DAYS: Record<TrafficRange, number> = {
  '7d': 7,
  '30d': 30,
  '90d': 90,
}

export type DateRange = {
  start: string
  end: string
  dates: string[]
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

/** Inclusive UTC calendar dates: 7d includes today and the previous six days. */
export function trafficDateRange(range: TrafficRange, now: Date): DateRange {
  const endUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()))
  const startUtc = new Date(endUtc.getTime() - (RANGE_DAYS[range] - 1) * 86_400_000)
  const dates: string[] = []
  for (let offset = 0; offset < RANGE_DAYS[range]; offset += 1) {
    dates.push(isoDate(new Date(startUtc.getTime() + offset * 86_400_000)))
  }
  return { start: isoDate(startUtc), end: isoDate(endUtc), dates }
}

type RawGroup = {
  count?: unknown
  sum?: Record<string, unknown> | null
  dimensions?: Record<string, unknown> | null
}

function numberValue(value: unknown): number {
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) && parsed >= 0 ? Math.round(parsed) : 0
}

function stringValue(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function rowsOf(account: Record<string, unknown>, key: string): RawGroup[] {
  const value = account[key]
  return Array.isArray(value) ? value as RawGroup[] : []
}

function roundShare(value: number): number {
  return Number.isFinite(value) ? Math.round(value * 10_000) / 10_000 : 0
}

function shareOf(value: number, total: number): number {
  return total > 0 ? roundShare(value / total) : 0
}

function groupCount(row: RawGroup | undefined): number {
  return numberValue(row?.count)
}

function groupVisits(row: RawGroup | undefined): number {
  return numberValue(row?.sum?.visits)
}

function isInternalHost(host: string, siteHost: string): boolean {
  const normalizedHost = host.toLowerCase().replace(/\.$/, '')
  const normalizedSite = siteHost.toLowerCase().replace(/\.$/, '')
  return normalizedHost === normalizedSite || normalizedHost.endsWith(`.${normalizedSite}`)
}

function normalizePages(groups: RawGroup[], totalPageViews: number): TrafficPageRow[] {
  return groups
    .map((group) => {
      const path = stringValue(group.dimensions?.requestPath) || '/'
      const pageViews = groupCount(group)
      return {
        path,
        pageViews,
        visits: groupVisits(group),
        share: shareOf(pageViews, totalPageViews),
      }
    })
    .filter((row) => row.pageViews > 0)
    .sort((a, b) => b.pageViews - a.pageViews || a.path.localeCompare(b.path))
    .slice(0, TOP_PAGE_LIMIT)
}

function normalizeReferrers(groups: RawGroup[], siteHost: string, totalVisits: number): TrafficReferrerRow[] {
  return groups
    .map((group) => {
      const host = stringValue(group.dimensions?.refererHost).trim().toLowerCase()
      const visits = groupVisits(group)
      return { host, visits, pageViews: groupCount(group) }
    })
    .filter((row) => row.pageViews > 0 && (row.host === '' || !isInternalHost(row.host, siteHost)))
    .sort((a, b) => b.visits - a.visits || b.pageViews - a.pageViews || a.host.localeCompare(b.host))
    .slice(0, SOURCE_LIMIT)
    .map(({ host, visits }) => ({ host, visits, share: shareOf(visits, totalVisits) }))
}

function normalizeBreakdown(
  groups: RawGroup[],
  dimension: string,
  totalPageViews: number,
): TrafficBreakdownRow[] {
  return groups
    .map((group) => {
      const key = stringValue(group.dimensions?.[dimension])
      const pageViews = groupCount(group)
      return {
        key,
        pageViews,
        visits: groupVisits(group),
        share: shareOf(pageViews, totalPageViews),
      }
    })
    .filter((row) => row.key && row.pageViews > 0)
    .sort((a, b) => b.pageViews - a.pageViews || a.key.localeCompare(b.key))
    .slice(0, AUDIENCE_LIMIT)
}

function normalizeSeries(groups: RawGroup[], dates: string[]): TrafficSeriesPoint[] {
  const byDate = new Map<string, { pageViews: number; visits: number }>()
  for (const group of groups) {
    const date = stringValue(group.dimensions?.date)
    if (!date) continue
    const current = byDate.get(date) ?? { pageViews: 0, visits: 0 }
    current.pageViews += groupCount(group)
    current.visits += groupVisits(group)
    byDate.set(date, current)
  }
  return dates.map((date) => ({
    date,
    pageViews: byDate.get(date)?.pageViews ?? 0,
    visits: byDate.get(date)?.visits ?? 0,
  }))
}

export function normalizeTrafficAccount(
  rawAccount: unknown,
  context: { range: TrafficRange; env: Pick<Env, 'CF_SITE_HOST'>; now: Date },
): TrafficOverview {
  if (!rawAccount || typeof rawAccount !== 'object') throw new Error('UPSTREAM_EMPTY')
  const account = rawAccount as Record<string, unknown>
  const range = trafficDateRange(context.range, context.now)
  const siteHost = context.env.CF_SITE_HOST || 'northsideboy.dev'

  const rumTotals = rowsOf(account, 'rumTotals')[0]
  const pageViews = groupCount(rumTotals)
  const visits = groupVisits(rumTotals)

  const edgeTotals = rowsOf(account, 'edgeTotals')[0]
  const requests = groupCount(edgeTotals)
  const bytes = numberValue(edgeTotals?.sum?.edgeResponseBytes)
  const errorRequests = groupCount(rowsOf(account, 'edgeErrors')[0])
  const verifiedBotRequests = groupCount(rowsOf(account, 'edgeBots')[0])

  const statuses: TrafficStatusRow[] = rowsOf(account, 'edgeStatuses')
    .map((group) => {
      const status = numberValue(group.dimensions?.edgeResponseStatus)
      const count = groupCount(group)
      return { status, requests: count, share: shareOf(count, requests) }
    })
    .filter((row) => row.status > 0 && row.requests > 0)
    .sort((a, b) => b.requests - a.requests || a.status - b.status)
    .slice(0, STATUS_LIMIT)

  return {
    ok: true,
    range: context.range,
    generatedAt: context.now.toISOString(),
    totals: { pageViews, visits },
    series: normalizeSeries(rowsOf(account, 'rumSeries'), range.dates),
    topPages: normalizePages(rowsOf(account, 'topPages'), pageViews),
    referrers: normalizeReferrers(rowsOf(account, 'referrers'), siteHost, visits),
    countries: normalizeBreakdown(rowsOf(account, 'countries'), 'countryName', pageViews),
    devices: normalizeBreakdown(rowsOf(account, 'devices'), 'deviceType', pageViews),
    browsers: normalizeBreakdown(rowsOf(account, 'browsers'), 'userAgentBrowser', pageViews),
    edge: {
      requests,
      bytes,
      errorRequests,
      errorShare: shareOf(errorRequests, requests),
      verifiedBotRequests,
      verifiedBotShare: shareOf(verifiedBotRequests, requests),
      statuses,
    },
  }
}

export function missingAnalyticsConfig(env: Partial<Env>): string[] {
  const required: (keyof Env)[] = [
    'FIREBASE_PROJECT_ID',
    'CF_ACCOUNT_ID',
    'CF_SITE_TAG',
    'CF_ANALYTICS_API_TOKEN',
  ]
  return required.filter((key) => !String(env[key] ?? '').trim())
}

export async function fetchAnalyticsTraffic(
  env: Env,
  range: TrafficRange,
  now: Date,
  fetcher: typeof fetch = fetch,
): Promise<TrafficOverview> {
  const dates = trafficDateRange(range, now)
  const variables = {
    acct: env.CF_ACCOUNT_ID,
    start: dates.start,
    end: dates.end,
    siteTag: env.CF_SITE_TAG,
    host: env.CF_SITE_HOST || 'northsideboy.dev',
  }

  let response: Response
  try {
    response = await fetcher(GRAPHQL_ENDPOINT, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${env.CF_ANALYTICS_API_TOKEN}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ query: TRAFFIC_QUERY, variables }),
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    })
  } catch {
    throw new Error('UPSTREAM_UNAVAILABLE')
  }

  if (!response.ok) throw new Error(`UPSTREAM_HTTP_${response.status}`)
  const payload = await response.json().catch(() => null) as {
    data?: { viewer?: { accounts?: unknown[] } }
    errors?: unknown[]
  } | null
  if (!payload || (Array.isArray(payload.errors) && payload.errors.length)) {
    throw new Error('UPSTREAM_GRAPHQL')
  }
  const accounts = payload.data?.viewer?.accounts
  const account = Array.isArray(accounts) ? accounts[0] : null
  return normalizeTrafficAccount(account, { range, env, now })
}
