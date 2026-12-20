import { asString, byteLength, clonePlain, isRecord, sameData } from './shared'

const PREFIX = 'sl-admin-article-history:v1:'
const MAX_ENTRIES = 12
const MAX_ENTRY_BYTES = 500_000
const MAX_HISTORY_BYTES = 1_800_000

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
  const translations = isRecord(data.translations) ? data.translations : {}
  const es = isRecord(translations.es) ? translations.es : {}
  const en = isRecord(translations.en) ? translations.en : {}
  return asString(es.title) || asString(en.title) || 'Artículo sin título'
}

function validEntry(entry: unknown): entry is ArticleHistoryEntry {
  if (!isRecord(entry)) return false
  return typeof entry.id === 'string'
    && typeof entry.savedAt === 'number'
    && Number.isFinite(entry.savedAt)
    && isRecord(entry.data)
}

export function readArticleHistory(articleId: string): ArticleHistoryEntry[] {
  if (!articleId) return []
  try {
    const raw = localStorage.getItem(keyFor(articleId))
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(validEntry)
  } catch {
    return []
  }
}

/** Append a snapshot, skipping an identical newest entry and capping count and size. */
export function recordArticleHistory(articleId: string, data: Record<string, unknown>): ArticleHistoryEntry[] {
  if (!articleId || !isRecord(data)) return articleId ? readArticleHistory(articleId) : []
  const current = readArticleHistory(articleId)
  const snapshot = clonePlain(data) as Record<string, unknown>
  if (current[0] && sameData(current[0].data, snapshot)) return current
  const entry: ArticleHistoryEntry = {
    id: globalThis.crypto?.randomUUID?.() ?? `version-${Date.now()}`,
    savedAt: Date.now(),
    title: titleOf(snapshot),
    status: asString(snapshot.status) || 'draft',
    data: snapshot,
  }
  if (byteLength(JSON.stringify(entry)) > MAX_ENTRY_BYTES) return current
  let next = [entry, ...current].slice(0, MAX_ENTRIES)
  const serialized = () => JSON.stringify(next)
  while (next.length > 1 && byteLength(serialized()) > MAX_HISTORY_BYTES) next = next.slice(0, -1)
  if (byteLength(serialized()) > MAX_HISTORY_BYTES) return current
  try {
    localStorage.setItem(keyFor(articleId), serialized())
    return next
  } catch {
    // History is a local convenience; editing still works without storage.
    return current
  }
}

export function clearArticleHistory(articleId: string): void {
  if (!articleId) return
  try {
    localStorage.removeItem(keyFor(articleId))
  } catch {
    // Storage is optional.
  }
}
