/** Guarded viewport media-query helpers for admin layout behaviour. */
export function matchesViewport(query: string): boolean {
  return (
    typeof window !== 'undefined'
    && typeof window.matchMedia === 'function'
    && window.matchMedia(query).matches
  )
}

export function isMobileViewport(): boolean {
  return matchesViewport('(max-width: 1023px)')
}

export function isDesktopViewport(): boolean {
  return matchesViewport('(min-width: 1024px)')
}
