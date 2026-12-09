export const REVIEW_PHOTO_URL_MAX = 4096

/**
 * Normalize a Google profile photo without importing the review schema layer.
 * The contact form and the review access gate share the Auth session, so this
 * helper must stay free of Zod and Firestore code.
 */
export function normalizeGooglePhotoUrl(value: string | null | undefined): string | null {
  if (!value || value.length > REVIEW_PHOTO_URL_MAX) return null
  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname.endsWith('.googleusercontent.com')
      ? value
      : null
  } catch {
    return null
  }
}
