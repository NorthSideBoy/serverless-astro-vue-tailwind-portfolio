export function dateValue(value: unknown): Date | null {
  if (value && typeof value === 'object' && typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate()
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (typeof value === 'string') {
    const date = new Date(value.length === 10 ? `${value}T00:00:00` : value)
    return Number.isNaN(date.getTime()) ? null : date
  }
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value
  return null
}

export function formatDate(value: unknown, locale = 'es'): string {
  const date = dateValue(value)
  if (!date) return 'Sin fecha'
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium' }).format(date)
}

export function formatDateTime(value: unknown, locale = 'es'): string {
  const date = dateValue(value)
  if (!date) return 'Sin fecha'
  return new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function formatRelative(value: unknown): string {
  const date = dateValue(value)
  if (!date) return 'sin fecha'
  const delta = Date.now() - date.getTime()
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour
  if (delta < minute) return 'ahora mismo'
  if (delta < hour) return `hace ${Math.floor(delta / minute)} min`
  if (delta < day) return `hace ${Math.floor(delta / hour)} h`
  if (delta < 7 * day) return `hace ${Math.floor(delta / day)} d`
  return formatDate(date)
}

export function formatMonth(value: unknown): string {
  const raw = typeof value === 'string' ? value : ''
  const match = /^(\d{4})-(\d{2})$/.exec(raw)
  if (!match) return 'Sin fecha'
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1)
  return new Intl.DateTimeFormat('es', { month: 'short', year: 'numeric' }).format(date)
}

export function monthRangeLabel(start: unknown, end: unknown): string {
  const from = formatMonth(start)
  if (end === null || end === undefined || end === '') return `${from} · actualidad`
  return `${from} — ${formatMonth(end)}`
}

export function yearRangeLabel(start: unknown, end: unknown): string {
  const from = typeof start === 'number' ? String(start) : '—'
  if (end === null || end === undefined) return `${from} · en curso`
  return `${from} — ${String(end)}`
}

export function truncate(value: string, length = 90): string {
  const clean = value.replace(/\s+/g, ' ').trim()
  return clean.length > length ? `${clean.slice(0, length - 1)}…` : clean
}

export async function copyText(value: string): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.clipboard) {
    throw new Error('El portapapeles no está disponible en este navegador.')
  }
  await navigator.clipboard.writeText(value)
}

export function mediaUrl(path: string): string {
  if (!path) return ''
  if (/^https?:\/\//.test(path)) return path
  const base = String(import.meta.env.PUBLIC_MEDIA_URL ?? '').replace(/\/$/, '')
  return base ? `${base}${path}` : path
}
