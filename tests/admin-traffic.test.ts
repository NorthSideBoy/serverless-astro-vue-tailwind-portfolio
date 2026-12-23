import { describe, expect, it } from 'vitest'
import { AnalyticsApiError, normalizeTrafficOverview } from '../src/lib/admin/analyticsApi'
import {
  browserLabel,
  countryLabel,
  deviceLabel,
  formatTrafficBytes,
  formatTrafficDate,
  formatTrafficDateLong,
  formatTrafficNumber,
  formatTrafficShare,
  pageTitle,
  referrerLabel,
  safePublicPath,
  statusTone,
  trafficRangeLabel,
} from '../src/components/admin/lib/traffic'

const payload = {
  ok: true,
  range: '7d',
  generatedAt: '2026-12-23T16:40:00.000Z',
  totals: { pageViews: '10', visits: 8 },
  series: [{ date: '2026-12-22', pageViews: 4, visits: 3 }],
  topPages: [{ path: '/', pageViews: 6, visits: 5, share: 0.6 }],
  referrers: [{ host: '', visits: 4, share: 0.5 }],
  countries: [{ key: 'VE', pageViews: 7, visits: 5, share: 0.7 }],
  devices: [{ key: 'mobile', pageViews: 10, visits: 8, share: 1 }],
  browsers: [{ key: 'ChromeMobile', pageViews: 10, visits: 8, share: 1 }],
  edge: {
    requests: 100,
    bytes: 2048,
    errorRequests: 25,
    errorShare: 0.25,
    verifiedBotRequests: 10,
    verifiedBotShare: 0.1,
    statuses: [{ status: 404, requests: 20, share: 0.2 }],
  },
}

describe('admin traffic API normalization', () => {
  it('normalizes the worker payload and coerces safe defaults', () => {
    const result = normalizeTrafficOverview(payload, '30d')
    expect(result.ok).toBe(true)
    expect(result.range).toBe('7d')
    expect(result.generatedAt).toBe('2026-12-23T16:40:00.000Z')
    expect(result.totals).toEqual({ pageViews: 10, visits: 8 })
    expect(result.series).toEqual([{ date: '2026-12-22', pageViews: 4, visits: 3 }])
    expect(result.edge.bytes).toBe(2048)
    expect(result.edge.errorShare).toBe(0.25)
    expect(result.referrers[0]?.host).toBe('')
  })

  it('falls back to the requested range when the payload omits a valid one', () => {
    const result = normalizeTrafficOverview({ ...payload, range: '1y' }, '90d')
    expect(result.range).toBe('90d')
  })

  it('rejects malformed or unsuccessful payloads', () => {
    expect(() => normalizeTrafficOverview(null, '30d')).toThrow(AnalyticsApiError)
    expect(() => normalizeTrafficOverview({ ...payload, ok: false }, '30d')).toThrow(AnalyticsApiError)
    expect(() => normalizeTrafficOverview({ ...payload, series: 'bad' }, '30d')).toThrow(AnalyticsApiError)
  })

  it('clamps shares and drops invalid rows', () => {
    const result = normalizeTrafficOverview({
      ...payload,
      topPages: [{ path: '/x', pageViews: 2, visits: 1, share: 1.8 }, { path: '', pageViews: 1, visits: 0, share: -1 }],
      series: [{ date: '', pageViews: 1, visits: 1 }, { date: '2026-12-22', pageViews: 1, visits: 1 }],
    }, '7d')
    expect(result.topPages[0]?.share).toBe(1)
    expect(result.topPages[1]?.path).toBe('/')
    expect(result.series).toHaveLength(1)
  })
})

describe('admin traffic formatting helpers', () => {
  it('formats ranges, numbers, bytes and shares in Spanish', () => {
    expect(trafficRangeLabel('7d')).toBe('Últimos 7 días')
    expect(trafficRangeLabel('30d')).toBe('Últimos 30 días')
    expect(trafficRangeLabel('90d')).toBe('Últimos 90 días')
    expect(formatTrafficNumber(12345)).toBe('12.345')
    expect(formatTrafficBytes(0)).toBe('0 B')
    expect(formatTrafficBytes(1536)).toBe('1,5 KB')
    expect(formatTrafficBytes(108718169)).toBe('104 MB')
    expect(formatTrafficShare(0.4248).replace(/\u00a0/g, ' ')).toBe('42,5 %')
    expect(formatTrafficShare(2).replace(/\u00a0/g, ' ')).toBe('100 %')
  })

  it('formats UTC dates and labels the audience dimensions', () => {
    expect(formatTrafficDate('2026-12-22')).toContain('22')
    expect(formatTrafficDateLong('2026-12-22')).toContain('2026')
    expect(countryLabel('VE')).toMatch(/Venezuela/i)
    expect(countryLabel('')).toBe('Desconocido')
    expect(deviceLabel('mobile')).toBe('Móvil')
    expect(deviceLabel('desktop')).toBe('Escritorio')
    expect(deviceLabel('tablet')).toBe('Tablet')
    expect(browserLabel('ChromeMobile')).toBe('Chrome Mobile')
    expect(browserLabel('')).toBe('Desconocido')
    expect(referrerLabel('')).toBe('Directo')
    expect(referrerLabel('www.google.com')).toBe('www.google.com')
  })

  it('keeps public paths safe and classifies status tones', () => {
    expect(pageTitle('/')).toBe('Inicio')
    expect(pageTitle('/en/')).toBe('Inicio (EN)')
    expect(pageTitle('/blog/')).toBe('/blog/')
    expect(safePublicPath('/blog/')).toBe('/blog/')
    expect(safePublicPath('//evil.test')).toBeNull()
    expect(safePublicPath('https://evil.test')).toBeNull()
    expect(safePublicPath('/\\evil')).toBeNull()
    expect(statusTone(200)).toBe('ok')
    expect(statusTone(301)).toBe('redirect')
    expect(statusTone(404)).toBe('client')
    expect(statusTone(500)).toBe('server')
  })
})
