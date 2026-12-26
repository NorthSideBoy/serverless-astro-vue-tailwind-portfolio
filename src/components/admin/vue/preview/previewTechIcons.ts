/**
 * Admin-preview match for Simple Icons using the same pure scoring rules as
 * the build resolver. The catalog is fetched from a pre-rendered admin
 * endpoint only by the isolated preview document, so public pages never carry
 * or download the Simple Icons dataset.
 */
import {
  isTechnologyIconData,
  normalizeTechnologyIconKey,
  resolveTechnologyIconMatch,
  type TechnologyIconData,
} from '@/data/techIconMatch'

let icons: TechnologyIconData[] | null = null
let loading: Promise<void> | null = null
const cache = new Map<string, string | null>()

export async function loadPreviewTechIcons(): Promise<void> {
  if (icons) return
  loading ??= fetch('/admin/tech-icons.json', { cache: 'force-cache' })
    .then((response) => response.ok ? response.json() : [])
    .then((data: unknown) => {
      icons = Array.isArray(data) ? data.filter(isTechnologyIconData) : []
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

export function resolvePreviewIconPath(key: string | undefined): string | null {
  if (!key || !icons || key.startsWith('lucide:')) return null
  const query = normalizeTechnologyIconKey(key)
  if (!query) return null
  if (cache.has(query)) return cache.get(query) ?? null
  const path = resolveTechnologyIconMatch(icons, key)?.path ?? null
  cache.set(query, path)
  return path
}
