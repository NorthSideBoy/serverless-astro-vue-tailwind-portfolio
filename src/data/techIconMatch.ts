/**
 * Pure Simple Icons matching rules shared by the build resolver, the admin
 * preview resolver and the build-time JSON catalog. This module never imports
 * the Simple Icons dataset so it can be used from client-safe code.
 */
export type TechnologyIconData = {
  slug: string
  title: string
  path: string
}

export function isTechnologyIconData(value: unknown): value is TechnologyIconData {
  return (
    typeof value === 'object'
    && value !== null
    && 'slug' in value
    && typeof value.slug === 'string'
    && 'title' in value
    && typeof value.title === 'string'
    && 'path' in value
    && typeof value.path === 'string'
  )
}

export function normalizeTechnologyIconKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/** 0 exact slug, 1 exact title, 2+ fuzzy prefix/substring; -1 no match. */
export function scoreTechnologyIcon(icon: TechnologyIconData, query: string): number {
  const slug = normalizeTechnologyIconKey(icon.slug)
  const title = normalizeTechnologyIconKey(icon.title)
  if (slug === query) return 0
  if (title === query) return 1
  if (slug.startsWith(query)) return 2
  if (title.startsWith(query)) return 3
  if (slug.includes(query)) return 4
  if (title.includes(query)) return 5
  return -1
}

/** Stable ordering: score, then title and slug by code point, never by ICU locale. */
export function compareTechnologyIconMatches(
  a: { icon: TechnologyIconData; score: number },
  b: { icon: TechnologyIconData; score: number },
): number {
  if (a.score !== b.score) return a.score - b.score
  if (a.icon.title < b.icon.title) return -1
  if (a.icon.title > b.icon.title) return 1
  if (a.icon.slug < b.icon.slug) return -1
  if (a.icon.slug > b.icon.slug) return 1
  return 0
}

export function resolveTechnologyIconMatch(
  icons: readonly TechnologyIconData[],
  key: string | undefined,
): (TechnologyIconData & { score: number }) | null {
  if (!key) return null
  const query = normalizeTechnologyIconKey(key)
  if (!query) return null
  const best = icons
    .map((icon) => ({ icon, score: scoreTechnologyIcon(icon, query) }))
    .filter((entry) => entry.score >= 0)
    .sort(compareTechnologyIconMatches)[0]
  return best ? { ...best.icon, score: best.score } : null
}
