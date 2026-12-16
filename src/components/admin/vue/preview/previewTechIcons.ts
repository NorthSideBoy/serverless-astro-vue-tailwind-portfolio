/**
 * Admin-preview color match for Simple Icons. The scoring rules mirror
 * src/lib/server/techIcons.ts. The catalog is fetched from a pre-rendered
 * admin endpoint only by the isolated preview document, so public pages never
 * carry or download the Simple Icons dataset.
 */
type IconData = { slug: string; title: string; path: string }

function isIconData(value: unknown): value is IconData {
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

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

let icons: IconData[] | null = null
let loading: Promise<void> | null = null
const cache = new Map<string, string | null>()

export async function loadPreviewTechIcons(): Promise<void> {
  if (icons) return
  loading ??= fetch('/admin/tech-icons.json', { cache: 'force-cache' })
    .then((response) => response.ok ? response.json() : [])
    .then((data: unknown) => {
      icons = Array.isArray(data) ? data.filter(isIconData) : []
      cache.clear()
    })
    .catch(() => {
      icons = []
    })
    .finally(() => {
      loading = null
    })
  await loading
}

function score(icon: IconData, query: string): number {
  const slug = normalize(icon.slug)
  const title = normalize(icon.title)
  if (slug === query) return 0
  if (title === query) return 1
  if (slug.startsWith(query)) return 2
  if (title.startsWith(query)) return 3
  if (slug.includes(query)) return 4
  if (title.includes(query)) return 5
  return -1
}

export function resolvePreviewIconPath(key: string | undefined): string | null {
  if (!key || !icons) return null
  const query = normalize(key)
  if (!query) return null
  if (cache.has(query)) return cache.get(query) ?? null
  const best = icons
    .map((icon) => ({ icon, score: score(icon, query) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => a.score - b.score
      || (a.icon.title < b.icon.title ? -1 : a.icon.title > b.icon.title ? 1 : 0)
      || (a.icon.slug < b.icon.slug ? -1 : a.icon.slug > b.icon.slug ? 1 : 0))[0]
  const path = best?.icon.path ?? null
  cache.set(query, path)
  return path
}
