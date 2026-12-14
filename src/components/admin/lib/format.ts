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

export type AdminDatePrecision = 'day' | 'month' | 'year'

const MONTH_NAMES = [
  'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio',
  'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre',
]
const MONTH_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/
const DAY_PATTERN = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/

function localDate(year: number, month: number, day = 1): Date | null {
  const date = new Date(year, month - 1, day, 12)
  if (
    date.getFullYear() !== year
    || date.getMonth() !== month - 1
    || date.getDate() !== day
  ) return null
  return date
}

export function parseAdminDate(value: unknown, precision: AdminDatePrecision): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime())
      ? null
      : localDate(value.getFullYear(), value.getMonth() + 1, value.getDate())
  }
  const raw = typeof value === 'string' ? value.trim() : typeof value === 'number' ? String(value) : ''
  if (!raw) return null
  if (precision === 'year' && /^\d{4}$/.test(raw)) {
    const year = Number(raw)
    return year >= 1000 ? localDate(year, 1, 1) : null
  }
  if (precision === 'month' && MONTH_PATTERN.test(raw)) {
    const [year, month] = raw.split('-').map(Number)
    return localDate(year!, month!)
  }
  if (precision === 'day' && DAY_PATTERN.test(raw)) {
    const [year, month, day] = raw.split('-').map(Number)
    return localDate(year!, month!, day!)
  }
  return null
}

export function parseAdminDateInput(value: unknown, precision: AdminDatePrecision): Date | null {
  const direct = parseAdminDate(value, precision === 'day' ? 'day' : precision === 'month' ? 'month' : 'year')
  if (direct) return direct
  const text = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!text) return null
  if (precision === 'year' && /^\d{4}$/.test(text)) return localDate(Number(text), 1)
  if (precision === 'month') {
    const slash = /^(\d{4})\/(\d{2})$/.exec(text)
    if (slash) return localDate(Number(slash[1]), Number(slash[2]))
  }
  if (precision === 'day') {
    const slash = /^(\d{4})\/(\d{2})\/(\d{2})$/.exec(text)
    if (slash) return localDate(Number(slash[1]), Number(slash[2]), Number(slash[3]))
  }

  const long = /^([a-záéíóú]+)\s+(?:de\s+)?(\d{4})$/.exec(text)
  if (long) {
    const month = MONTH_NAMES.indexOf(long[1]!)
    if (month >= 0) return localDate(Number(long[2]), month + 1)
  }
  if (precision === 'month') return null
  const short = /^(\d{1,2})\s+([a-záéíóú]+)\s+(\d{4})$/.exec(text)
  if (!short) return null
  const month = MONTH_SHORT.indexOf(short[2]!.slice(0, 3))
  if (month < 0) return null
  return localDate(Number(short[3]), month + 1, Number(short[1]))
}

export function dateToAdminValue(date: Date, precision: AdminDatePrecision): string {
  const year = String(date.getFullYear()).padStart(4, '0')
  if (precision === 'year') return year
  const month = String(date.getMonth() + 1).padStart(2, '0')
  if (precision === 'month') return `${year}-${month}`
  return `${year}-${month}-${String(date.getDate()).padStart(2, '0')}`
}

export function formatAdminDateValue(value: unknown, precision: AdminDatePrecision): string {
  const date = parseAdminDate(value, precision)
  if (!date) return ''
  if (precision === 'year') return dateToAdminValue(date, 'year')
  return dateToAdminValue(date, precision).replaceAll('-', '/')
}

export function formatMonth(value: unknown): string {
  const raw = typeof value === 'string' ? value : ''
  const match = /^(\d{4})-(\d{2})$/.exec(raw)
  if (!match) return 'Sin fecha'
  const date = new Date(Number(match[1]), Number(match[2]) - 1, 1)
  return new Intl.DateTimeFormat('es', { month: 'short', year: 'numeric' }).format(date).replace('.', '')
}

export function monthRangeLabel(start: unknown, end: unknown): string {
  const from = formatMonth(start)
  if (end === null || end === undefined || end === '') return `${from} — actualidad`
  return `${from} — ${formatMonth(end)}`
}

export function yearRangeLabel(start: unknown, end: unknown): string {
  const from = typeof start === 'number' ? String(start) : '—'
  if (end === null || end === undefined) return `${from} — en curso`
  return `${from} — ${String(end)}`
}

export function projectRangeLabel(start: unknown, end: unknown): string {
  const raw = typeof start === 'string' ? start : ''
  if (!MONTH_PATTERN.test(raw)) return ''
  if (end === null || end === undefined || end === '') return `${formatMonth(raw)} — actualidad`
  const finish = typeof end === 'string' ? end : ''
  if (!MONTH_PATTERN.test(finish)) return formatMonth(raw)
  if (raw.endsWith('-01') && finish.endsWith('-12') && raw.slice(0, 4) === finish.slice(0, 4)) {
    return raw.slice(0, 4)
  }
  return `${formatMonth(raw)} — ${formatMonth(finish)}`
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
