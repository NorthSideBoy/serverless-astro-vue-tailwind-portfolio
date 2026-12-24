import { normalizeIdentityRole } from '../identity'
import type { CollectionName } from './registry'

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

// Convert retired section fields on read, without changing the source or
// dropping unrelated unknown fields that the strict schemas should report.
function normalizeSectionCopy(sectionId: unknown, raw: unknown) {
  if (!isRecord(raw)) return raw
  const copy = { ...raw }
  if (sectionId === 'about') {
    if (typeof copy.titleAccent === 'string' && copy.titleAccent.trim() && typeof copy.title === 'string') {
      copy.title = `${copy.title.trim()}, ${copy.titleAccent.trim()}`
    }
    delete copy.titleAccent
    delete copy.emphasis
  }
  // The AI method cards now place links inline instead of in a separate shelf.
  if (sectionId === 'ai') {
    delete copy.tools
    delete copy.toolsTitle
  }
  for (const key of ['stats', 'facts', 'roles', 'primary', 'complementary', 'areas', 'practices']) {
    const rows = copy[key]
    if (!Array.isArray(rows)) continue
    copy[key] = rows.map(row => {
      if (!isRecord(row) || !('uid' in row)) return row
      const { uid, ...fields } = row
      return fields
    })
  }
  return copy
}

function normalizeSiteSettings(source: Record<string, unknown>): Record<string, unknown> {
  if (!isRecord(source.identity)) return source
  const identity = { ...source.identity }
  delete identity.since
  delete identity.languages
  identity.role = normalizeIdentityRole(identity.role)
  return { ...source, identity }
}

/** Keep the persisted schemas strict; new writes use only the current shape. */
export function normalizeLegacyEditorialDocument(
  collection: CollectionName,
  source: Record<string, unknown>,
): Record<string, unknown> {
  if (collection === 'articles' || collection === 'reviews') return source
  if (collection === 'siteSettings') {
    const { slug: _slug, ...data } = source
    return normalizeSiteSettings(data)
  }
  if (collection !== 'siteSections' && !('slug' in source)) return source
  const { slug, ...data } = source
  if (collection !== 'siteSections') return data
  if (slug !== undefined && data.sectionId !== undefined && data.sectionId !== slug) {
    throw new Error(`siteSections/${String(source.id)}: conflicting sectionId and legacy slug`)
  }
  data.sectionId ??= slug
  if (isRecord(data.copy)) {
    const copy = { ...data.copy }
    for (const lang of ['es', 'en']) {
      if (lang in copy) copy[lang] = normalizeSectionCopy(data.sectionId, copy[lang])
    }
    data.copy = copy
  }
  return data
}
