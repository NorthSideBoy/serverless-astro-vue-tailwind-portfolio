/**
 * Shared visitor review constraints. Zod schemas, repositories, admin fields
 * and copy consume these values instead of repeating literals. Firestore Rules
 * repeat the numbers because rules cannot import TypeScript.
 */
export const REVIEW_LIMITS = {
  ratingMin: 1,
  ratingMax: 5,
  quoteMin: 40,
  quoteMax: 400,
  rolesMax: 3,
  roleMin: 2,
  roleMax: 60,
  relationsMax: 3,
  photoUrlMax: 4096,
  photoMaxBytes: 10 * 1024 * 1024,
} as const
