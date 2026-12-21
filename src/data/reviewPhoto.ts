export const REVIEW_PHOTO_URL_MAX = 4096

export function isGooglePhotoUrl(value: string): boolean {
  if (!value || value.length > REVIEW_PHOTO_URL_MAX) return false
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname.endsWith('.googleusercontent.com')
  } catch {
    return false
  }
}

/**
 * Normalize a Google profile photo without importing the review schema layer.
 * The contact form and the review access gate share the Auth session, so this
 * helper must stay free of Zod and Firestore code.
 */
export function normalizeGooglePhotoUrl(value: string | null | undefined): string | null {
  if (!value || !isGooglePhotoUrl(value)) return null
  return value
}
