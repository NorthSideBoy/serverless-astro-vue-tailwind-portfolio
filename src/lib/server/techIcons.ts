import * as simpleIcons from 'simple-icons'

// Simple Icons is CC0; the marks themselves are trademarks of their owners.

import {
  isTechnologyIconData,
  normalizeTechnologyIconKey,
  resolveTechnologyIconMatch,
  type TechnologyIconData,
} from '@/data/techIconMatch'

export type TechnologyIconMatch = TechnologyIconData & {
  /** 0 exact slug, 1 exact title, 2+ fuzzy prefix/substring. */
  score: number
}

const icons = Object.values(simpleIcons).filter(isTechnologyIconData)
const cache = new Map<string, TechnologyIconMatch | null>()
const customIconChecks = new Map<string, Promise<boolean>>()

/**
 * Resolve a technology `icon` key against Simple Icons.
 *
 * There are no per-key aliases. Ambiguous or missing marks belong in
 * Firestore as `customIcon`, not as an exception in this module.
 */
export function resolveTechnologyIcon(key: string | undefined): TechnologyIconMatch | null {
  if (!key) return null
  const query = normalizeTechnologyIconKey(key)
  if (!query) return null
  const cached = cache.get(query)
  if (cached !== undefined) return cached
  const match = resolveTechnologyIconMatch(icons, key)
  cache.set(query, match)
  return match
}

export function resolveTechnologyIconPath(key: string | undefined): string | null {
  return resolveTechnologyIcon(key)?.path ?? null
}

/**
 * Build-time guard for custom technology icons. A missing R2 object, a
 * non-SVG response or a network failure returns `false` so the build can fall
 * back to the generic icon instead of rendering an empty mask.
 *
 * The cache prevents duplicate HEAD requests for the same URL.
 */
export function verifyCustomIconUrl(url: string): Promise<boolean> {
  const cached = customIconChecks.get(url)
  if (cached) return cached

  const check = fetch(url, {
    method: 'HEAD',
    signal: AbortSignal.timeout(5_000),
  })
    .then(
      (response) =>
        response.ok &&
        response.headers.get('content-type')?.toLowerCase().includes('image/svg+xml') === true,
    )
    .catch(() => false)

  customIconChecks.set(url, check)
  return check
}
