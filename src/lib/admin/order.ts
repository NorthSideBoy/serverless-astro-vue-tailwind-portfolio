import type { AdminRecord } from './validation'

/** Next explicit publication order from a fresh record list (R-DATA-12). */
export function nextOrderAfter(rows: readonly AdminRecord[]): number {
  let max = -1
  for (const row of rows) {
    const value = row.data.order
    if (typeof value === 'number' && Number.isInteger(value) && value >= 0) {
      max = Math.max(max, value)
    }
  }
  return max + 1
}

export const orderableCollections = [
  'articles',
  'projects',
  'experience',
  'education',
  'certifications',
  'technologies',
  'stackGroups',
  'reviews',
] as const

export type OrderableCollection = (typeof orderableCollections)[number]

export function isOrderableCollection(value: string): value is OrderableCollection {
  return orderableCollections.some((collection) => collection === value)
}

/** The document order is a non-negative integer; the UI shows it from 1. */
export function adminOrderOf(row: AdminRecord): number | null {
  const value = row.data.order
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value : null
}

export function expectedOrderMap(rows: readonly AdminRecord[]): Record<string, number | null> {
  return Object.fromEntries(rows.map((row) => [row.id, adminOrderOf(row)]))
}

/**
 * Guard a batch reorder against a list that changed after the dialog opened.
 * `current` must already be scoped the same way as `ids`: every record for an
 * editorial collection, or only the approved reviews.
 */
export function verifyOrderSnapshot(
  current: readonly AdminRecord[],
  ids: readonly string[],
  expected: Readonly<Record<string, number | null>>,
): string | null {
  if (new Set(ids).size !== ids.length) return 'El orden contiene registros duplicados.'
  if (current.length !== ids.length || Object.keys(expected).length !== ids.length) {
    return 'La lista cambió desde que abriste el orden. Vuelve a abrirlo.'
  }

  const byId = new Map(current.map((row) => [row.id, row]))
  for (const id of ids) {
    const row = byId.get(id)
    if (!row) return 'La lista cambió desde que abriste el orden. Vuelve a abrirlo.'
    if (!(id in expected)) return 'El orden cambió desde que abriste el diálogo. Vuelve a abrirlo.'
    if (adminOrderOf(row) !== expected[id]) {
      return 'El orden cambió en otra sesión. Vuelve a abrirlo y revisa las posiciones.'
    }
  }
  return null
}
