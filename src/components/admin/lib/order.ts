import type { CollectionName } from '@/data/schemas/registry'
import type { AdminRecord } from '@/lib/admin/validation'
import { adminOrderOf, isOrderableCollection } from '@/lib/admin/order'
import { sortReviewsForPublication } from './reviews'
import { asRecord, asString } from './shared'

const MAX_ORDER = Number.MAX_SAFE_INTEGER

export function collectionHasOrder(collection: CollectionName): boolean {
  return isOrderableCollection(collection)
}

/**
 * Initial order for the publication dialog. Articles mirror the public blog:
 * newest first, then `order` breaks ties inside the same date. Drafts stay
 * after the published rows because they have no public position. Reviews mirror
 * the public order: explicit position first, then newest first.
 */
export function sortRowsForOrder(collection: CollectionName, rows: readonly AdminRecord[]): AdminRecord[] {
  if (collection === 'articles') return [...rows].sort(compareArticleRows)
  if (collection === 'reviews') return sortReviewsForPublication(rows)
  return [...rows].sort(compareOrderRows)
}

function compareOrderRows(left: AdminRecord, right: AdminRecord): number {
  const difference = (adminOrderOf(left) ?? MAX_ORDER) - (adminOrderOf(right) ?? MAX_ORDER)
  return difference || left.id.localeCompare(right.id)
}

function compareArticleRows(left: AdminRecord, right: AdminRecord): number {
  const leftData = asRecord(left.data)
  const rightData = asRecord(right.data)
  const leftPublished = leftData.status === 'published'
  const rightPublished = rightData.status === 'published'
  if (leftPublished !== rightPublished) return leftPublished ? -1 : 1
  if (leftPublished) {
    const date = asString(rightData.publishedAt).localeCompare(asString(leftData.publishedAt))
    if (date) return date
  }
  return compareOrderRows(left, right)
}

/** Rows that can exchange positions: one date for published articles, one group for drafts. */
export function articleOrderGroup(row: AdminRecord): string {
  const data = asRecord(row.data)
  if (data.status !== 'published') return 'draft'
  return asString(data.publishedAt) || 'sin-fecha'
}

export function orderGroupRange(
  rows: readonly AdminRecord[],
  index: number,
  grouped: boolean,
): { start: number; end: number } {
  if (!grouped || !rows[index]) return { start: 0, end: rows.length - 1 }
  const key = articleOrderGroup(rows[index]!)
  let start = index
  let end = index
  while (start > 0 && articleOrderGroup(rows[start - 1]!) === key) start -= 1
  while (end < rows.length - 1 && articleOrderGroup(rows[end + 1]!) === key) end += 1
  return { start, end }
}

/** Parse the 1-based position the editor types; returns the 0-based index. */
export function parseOrderPosition(raw: string, total: number): number | null {
  const value = raw.trim()
  if (!/^\d+$/.test(value)) return null
  const position = Number(value)
  if (!Number.isInteger(position) || position < 1 || position > total) return null
  return position - 1
}

/**
 * The 1-based position the order dialog shows for a record. It follows the
 * same sorting as the dialog, so articles reflect their date groups instead of
 * the stored `order` alone.
 */
export function orderPositionOf(rows: readonly AdminRecord[], id: string): number | null {
  const index = rows.findIndex((row) => row.id === id)
  return index >= 0 ? index + 1 : null
}
