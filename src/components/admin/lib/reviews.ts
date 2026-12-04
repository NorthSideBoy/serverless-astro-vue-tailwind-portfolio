import type { AdminRecord } from '@/lib/admin/validation'
import { asRecord, asString, asStringArray } from './shared'

/** Firestore Timestamps and ISO strings both reach the CMS. */
export function reviewTimestampMillis(value: unknown): number {
  if (value && typeof value === 'object' && 'toDate' in value) {
    const toDate = (value as { toDate?: unknown }).toDate
    if (typeof toDate === 'function') {
      const date = toDate.call(value)
      return date instanceof Date ? date.getTime() : 0
    }
  }
  const date = new Date(String(value))
  return Number.isNaN(date.getTime()) ? 0 : date.getTime()
}

/**
 * Mirror the public sort: explicit order first, then newest first for reviews
 * without one. The order dialog saves an explicit position for every approved
 * review, which normalizes legacy rows.
 */
export function sortReviewsForPublication(rows: readonly AdminRecord[]): AdminRecord[] {
  return [...rows].sort((left, right) => {
    const leftData = asRecord(left.data)
    const rightData = asRecord(right.data)
    const leftOrder = typeof leftData.order === 'number' ? leftData.order : Number.POSITIVE_INFINITY
    const rightOrder = typeof rightData.order === 'number' ? rightData.order : Number.POSITIVE_INFINITY
    if (leftOrder !== rightOrder) return leftOrder - rightOrder
    return reviewTimestampMillis(rightData.createdAt) - reviewTimestampMillis(leftData.createdAt)
  })
}

/** Append a newly approved review after every explicitly ordered review. */
export function nextReviewOrder(rows: readonly AdminRecord[]): number {
  const approved = rows.filter((row) => asRecord(row.data).approved === true)
  const explicit = approved
    .map((row) => asRecord(row.data).order)
    .filter((value): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 0)
  if (explicit.length) return Math.max(...explicit) + 1
  return approved.length
}

export function reviewDraft(row: AdminRecord): {
  quote: string
  experienceIds: string[]
  projectSlugs: string[]
} {
  const data = asRecord(row.data)
  return {
    quote: asString(data.quote),
    experienceIds: asStringArray(data.experienceIds),
    projectSlugs: asStringArray(data.projectSlugs),
  }
}
