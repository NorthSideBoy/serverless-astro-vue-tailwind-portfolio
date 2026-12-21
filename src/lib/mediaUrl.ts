/** Resolve a Firestore relative media path through PUBLIC_MEDIA_URL. */
export function mediaUrl(path: string): string {
  if (!path) return ''
  if (/^https?:\/\//.test(path)) return path
  const base = String(import.meta.env.PUBLIC_MEDIA_URL ?? '').replace(/\/$/, '')
  return base ? `${base}${path}` : path
}
