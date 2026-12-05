export type UnknownRecord = Record<string, unknown>

export function isRecord(value: unknown): value is UnknownRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

export function asRecord(value: unknown): UnknownRecord {
  return isRecord(value) ? value : {}
}

export function asString(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

export function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

export function asBoolean(value: unknown): boolean {
  return value === true
}

export function asStringArray(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export function localized(value: unknown): { es: string; en: string } {
  const record = asRecord(value)
  return { es: asString(record.es), en: asString(record.en) }
}

export function ensureRecord(parent: UnknownRecord, key: string): UnknownRecord {
  if (!isRecord(parent[key])) parent[key] = {}
  return parent[key] as UnknownRecord
}

export function ensureLocalized(parent: UnknownRecord, key: string): { es: string; en: string } {
  const target = ensureRecord(parent, key)
  if (typeof target.es !== 'string') target.es = ''
  if (typeof target.en !== 'string') target.en = ''
  return target as { es: string; en: string }
}

export function cloneData<T>(value: T): T {
  return structuredClone(value)
}

/** Deep clone a reactive draft without hitting structuredClone's proxy limits. */
export function clonePlain<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function sameData(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}
