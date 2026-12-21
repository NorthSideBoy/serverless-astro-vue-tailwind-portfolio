/**
 * Convert Firestore Timestamps, ISO strings, Dates and numeric timestamps into
 * milliseconds. Invalid values return 0 so ordering remains deterministic.
 */
export function timestampToMillis(value: unknown): number {
  if (typeof value === 'string') {
    const millis = new Date(value).getTime()
    return Number.isNaN(millis) ? 0 : millis
  }
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? 0 : value.getTime()
  if (value && typeof value === 'object') {
    const withMillis = value as { toMillis?: unknown }
    if (typeof withMillis.toMillis === 'function') {
      const millis = (withMillis.toMillis as () => number).call(value)
      return typeof millis === 'number' && Number.isFinite(millis) ? millis : 0
    }
    const withToDate = value as { toDate?: unknown }
    if (typeof withToDate.toDate === 'function') {
      const date = (withToDate.toDate as () => Date).call(value)
      return date instanceof Date && !Number.isNaN(date.getTime()) ? date.getTime() : 0
    }
    const seconds = (value as { seconds?: unknown }).seconds
    if (typeof seconds === 'number' && Number.isFinite(seconds)) return seconds * 1000
  }
  return 0
}
