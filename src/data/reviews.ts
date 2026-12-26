import type { Locale } from './schemas/primitives'
import type { ReviewTimestamp } from './schemas/review'
import { REVIEW_LIMITS } from './reviewLimits'
import { timestampToMillis } from '@/lib/timestampMillis'

export { normalizeGooglePhotoUrl } from './reviewPhoto'
export { REVIEW_LIMITS } from './reviewLimits'

export type ReviewDraft = {
  anchorId: string
  roles: string[]
  experienceIds: string[]
  projectIds: string[]
  rating: number | null
  quote: string
  locale: Locale
}

export type ReviewDraftIssue =
  | 'roles-required'
  | 'roles-max'
  | 'role-length'
  | 'rating-required'
  | 'rating-invalid'
  | 'quote-min'
  | 'quote-max'
  | 'relations-max'
  | 'anchor-invalid'
  | 'locale-invalid'

export type ReviewDraftErrors = Partial<
  Record<'roles' | 'rating' | 'quote' | 'relations' | 'anchorId' | 'locale', ReviewDraftIssue>
>

const anchorPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

export function normalizeRoles(values: readonly string[]): string[] {
  const seen = new Set<string>()
  const roles: string[] = []

  for (const value of values) {
    const role = value.trim()
    if (!role) continue

    const key = role.toLocaleLowerCase()
    if (seen.has(key)) continue

    seen.add(key)
    roles.push(role)
  }

  return roles
}

export function validateReviewDraft(draft: ReviewDraft): ReviewDraftErrors {
  const errors: ReviewDraftErrors = {}
  const roles = normalizeRoles(draft.roles)

  if (!roles.length) errors.roles = 'roles-required'
  else if (roles.length > REVIEW_LIMITS.rolesMax) errors.roles = 'roles-max'
  else if (
    roles.some(
      (role) =>
        role.length < REVIEW_LIMITS.roleMin || role.length > REVIEW_LIMITS.roleMax,
    )
  ) {
    errors.roles = 'role-length'
  }

  if (draft.rating === null) {
    errors.rating = 'rating-required'
  } else if (
    !Number.isInteger(draft.rating)
    || draft.rating < REVIEW_LIMITS.ratingMin
    || draft.rating > REVIEW_LIMITS.ratingMax
  ) {
    errors.rating = 'rating-invalid'
  }

  const quote = draft.quote.trim()
  if (quote.length < REVIEW_LIMITS.quoteMin) errors.quote = 'quote-min'
  else if (quote.length > REVIEW_LIMITS.quoteMax) errors.quote = 'quote-max'

  if (
    draft.experienceIds.length + draft.projectIds.length >
    REVIEW_LIMITS.relationsMax
  ) {
    errors.relations = 'relations-max'
  }

  if (draft.anchorId.length > 40 || !anchorPattern.test(draft.anchorId)) {
    errors.anchorId = 'anchor-invalid'
  }

  if (draft.locale !== 'es' && draft.locale !== 'en') {
    errors.locale = 'locale-invalid'
  }

  return errors
}

export function reviewRatingSummary(
  reviews: readonly { rating: number }[],
): { average: number; count: number } | null {
  if (!reviews.length) return null
  const average = reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
  return {
    average: Math.round(average * 10) / 10,
    count: reviews.length,
  }
}

export function initialsFromName(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)

  const initials = parts
    .map((part) => Array.from(part)[0] ?? '')
    .join('')
    .toLocaleUpperCase()

  return initials || '?'
}

/** Public anchors avoid exposing the Firebase UID in the rendered HTML. */
export function createReviewAnchorId(): string {
  const bytes = new Uint8Array(4)
  globalThis.crypto.getRandomValues(bytes)
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('')
  return `r-${suffix}`
}

/**
 * Editorial rows may pin themselves with `order`; visitor reviews fall back to
 * newest first. The function is shared by the Firestore loader and fixtures.
 */
export function sortReviewDocuments<T extends { order?: number; createdAt: ReviewTimestamp }>(
  reviews: readonly T[],
): T[] {
  return [...reviews].sort((left, right) => {
    const leftOrder = left.order ?? Number.POSITIVE_INFINITY
    const rightOrder = right.order ?? Number.POSITIVE_INFINITY

    if (leftOrder !== rightOrder) return leftOrder - rightOrder
    return timestampToMillis(right.createdAt) - timestampToMillis(left.createdAt)
  })
}
