import { asRecord, asString, clonePlain } from './shared'

const PREFIX = 'sl-admin-article-history:v1:'
const MAX_ENTRIES = 12

export type ArticleHistoryEntry = {
  id: string
  savedAt: number
  title: string
  status: string
  data: Record<string, unknown>
}

function keyFor(articleId: string): string {
  return `${PREFIX}${articleId}`
}

function titleOf(data: Record<string, unknown>): string {
  const translations = asRecord(data.translations)
  const es = asRecord(translations.es)
  const en = asRecord(translations.en)
  return asString(es.title) || asString(en.title) || 'Artículo sin título'
}

export function readArticleHistory(articleId: string): ArticleHistoryEntry[] {
  if (!articleId) return []
  try {
    const raw = localStorage.getItem(keyFor(articleId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter((entry): entry is ArticleHistoryEntry =>
      Boolean(entry) && typeof entry === 'object'
      && typeof (entry as ArticleHistoryEntry).id === 'string'
      && typeof (entry as ArticleHistoryEntry).savedAt === 'number'
      && Boolean((entry as ArticleHistoryEntry).data),
    )
  } catch {
    return []
  }
}

/** Append a snapshot, skipping an identical newest entry and capping the list. */
export function recordArticleHistory(articleId: string, data: Record<string, unknown>): ArticleHistoryEntry[] {
  if (!articleId) return []
  const current = readArticleHistory(articleId)
  const snapshot = clonePlain(data) as Record<string, unknown>
  if (current[0] && JSON.stringify(current[0].data) === JSON.stringify(snapshot)) return current
  const entry: ArticleHistoryEntry = {
    id: globalThis.crypto?.randomUUID?.() ?? `version-${Date.now()}`,
    savedAt: Date.now(),
    title: titleOf(snapshot),
    status: asString(snapshot.status) || 'draft',
    data: snapshot,
  }
  const next = [entry, ...current].slice(0, MAX_ENTRIES)
  try {
    localStorage.setItem(keyFor(articleId), JSON.stringify(next))
  } catch {
    // History is a local convenience; editing still works without storage.
  }
  return next
}
