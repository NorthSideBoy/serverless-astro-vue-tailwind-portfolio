export const TRAFFIC_RANGES = ['7d', '30d', '90d'] as const

export type TrafficRange = (typeof TRAFFIC_RANGES)[number]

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

export type Env = {
  FIREBASE_PROJECT_ID: string
  ALLOWED_ORIGINS: string
  CF_ACCOUNT_ID: string
  CF_SITE_TAG: string
  CF_SITE_HOST: string
  CF_ANALYTICS_API_TOKEN: string
}

export function isTrafficRange(value: string | null | undefined): value is TrafficRange {
  return value === '7d' || value === '30d' || value === '90d'
}
