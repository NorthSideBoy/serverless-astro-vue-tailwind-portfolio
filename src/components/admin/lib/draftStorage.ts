import type { CollectionName } from '@/data/schemas/registry'
import { sameData } from './shared'

const PREFIX = 'sl-admin-draft:v1:'
const MAX_DRAFT_BYTES = 1_500_000

export type StoredDraft = {
  version: 1
  savedAt: number
  data: Record<string, unknown>
  /** Last server-edited timestamp the local snapshot was based on. */
  baseUpdatedAt?: string
}

function keyFor(collection: CollectionName, id: string): string {
  return `${PREFIX}${collection}:${id || 'new'}`
}

export function readDraft(collection: CollectionName, id: string): StoredDraft | null {
  try {
    const raw = localStorage.getItem(keyFor(collection, id))
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredDraft>
    if (parsed.version !== 1 || typeof parsed.savedAt !== 'number' || !parsed.data) return null
    if (parsed.baseUpdatedAt !== undefined && typeof parsed.baseUpdatedAt !== 'string') return null
    return parsed as StoredDraft
  } catch {
    return null
  }
}

export function writeDraft(
  collection: CollectionName,
  id: string,
  data: Record<string, unknown>,
  baseUpdatedAt?: string,
): boolean {
  try {
    const payload: StoredDraft = {
      version: 1,
      savedAt: Date.now(),
      data,
      ...(baseUpdatedAt ? { baseUpdatedAt } : {}),
    }
    const serialized = JSON.stringify(payload)
    if (serialized.length > MAX_DRAFT_BYTES) return false
    localStorage.setItem(keyFor(collection, id), serialized)
    return true
  } catch {
    // Storage is optional. The editor still works without local recovery.
    return false
  }
}

export function clearDraft(collection: CollectionName, id: string): void {
  try {
    localStorage.removeItem(keyFor(collection, id))
  } catch {
    // Ignore unavailable storage.
  }
}

/** Remove every editorial draft from this browser. */
export function clearAllDrafts(): number {
  let removed = 0
  try {
    const keys: string[] = []
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index)
      if (key?.startsWith(PREFIX)) keys.push(key)
    }
    for (const key of keys) {
      localStorage.removeItem(key)
      removed++
    }
  } catch {
    // Storage is optional.
  }
  return removed
}

export function draftDiffers(draft: StoredDraft | null, baseline: unknown): draft is StoredDraft {
  return draft !== null && !sameData(draft.data, baseline)
}
