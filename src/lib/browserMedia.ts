/** Guarded media-query helpers shared by browser scripts. */
export function matchesMedia(query: string): boolean {
  return (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(query).matches
  )
}

export function onMediaChange(query: string, handler: (matches: boolean) => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {}
  const media = window.matchMedia(query)
  if (typeof media.addEventListener !== 'function') return () => {}
  const listener = (event: MediaQueryListEvent) => handler(event.matches)
  media.addEventListener('change', listener)
  return () => media.removeEventListener('change', listener)
}
