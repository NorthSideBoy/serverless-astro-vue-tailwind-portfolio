import type { TrafficRange } from '@/lib/admin/analyticsApi'

export const trafficRangeOptions: { value: TrafficRange; label: string; longLabel: string }[] = [
  { value: '7d', label: '7 días', longLabel: 'Últimos 7 días' },
  { value: '30d', label: '30 días', longLabel: 'Últimos 30 días' },
  { value: '90d', label: '90 días', longLabel: 'Últimos 90 días' },
]

export function trafficRangeLabel(range: TrafficRange): string {
  return trafficRangeOptions.find((option) => option.value === range)?.longLabel ?? 'Últimos 30 días'
}

const integerFormatter = new Intl.NumberFormat('es', { maximumFractionDigits: 0 })
const shareFormatter = new Intl.NumberFormat('es', { style: 'percent', maximumFractionDigits: 1 })

export function formatTrafficNumber(value: number): string {
  return integerFormatter.format(Math.max(0, Math.round(value)))
}

export function formatTrafficBytes(bytes: number): string {
  const value = Number.isFinite(bytes) && bytes > 0 ? bytes : 0
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let size = value
  let unit = 0
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024
    unit += 1
  }
  const decimals = unit === 0 ? 0 : size >= 100 ? 0 : size >= 10 ? 1 : 2
  const number = new Intl.NumberFormat('es', { maximumFractionDigits: decimals }).format(size)
  return `${number} ${units[unit]}`
}

export function formatTrafficShare(share: number): string {
  return shareFormatter.format(Math.min(1, Math.max(0, Number.isFinite(share) ? share : 0)))
}

function parseIsoDate(value: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null
  const date = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(date.getTime()) ? null : date
}

export function formatTrafficDate(value: string): string {
  const date = parseIsoDate(value)
  if (!date) return value
  return new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    .format(date)
    .replace('.', '')
}

export function formatTrafficDateLong(value: string): string {
  const date = parseIsoDate(value)
  if (!date) return value
  return new Intl.DateTimeFormat('es', { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
}

let regionNames: Intl.DisplayNames | null = null

export function countryLabel(code: string): string {
  const normalized = code.trim().toUpperCase()
  if (!normalized || normalized === 'XX' || normalized === 'T1') return 'Desconocido'
  try {
    regionNames ??= new Intl.DisplayNames(['es'], { type: 'region' })
    const label = regionNames.of(normalized)
    return label && label !== normalized ? label : normalized
  } catch {
    return normalized
  }
}

export function deviceLabel(type: string): string {
  const normalized = type.trim().toLowerCase()
  if (normalized === 'mobile') return 'Móvil'
  if (normalized === 'desktop') return 'Escritorio'
  if (normalized === 'tablet') return 'Tablet'
  if (!normalized) return 'Desconocido'
  return type
}

export function browserLabel(name: string): string {
  const clean = name.trim()
  if (!clean) return 'Desconocido'
  return clean.replace(/([a-z0-9])([A-Z])/g, '$1 $2')
}

export function referrerLabel(host: string): string {
  return host.trim() ? host : 'Directo'
}

export function pageTitle(path: string): string {
  if (path === '/') return 'Inicio'
  if (path === '/en/') return 'Inicio (EN)'
  return path
}

export function safePublicPath(path: string): string | null {
  if (!path.startsWith('/') || path.startsWith('//') || path.includes('\\')) return null
  return path
}

export function statusTone(status: number): 'ok' | 'redirect' | 'client' | 'server' {
  if (status >= 500) return 'server'
  if (status >= 400) return 'client'
  if (status >= 300) return 'redirect'
  return 'ok'
}
