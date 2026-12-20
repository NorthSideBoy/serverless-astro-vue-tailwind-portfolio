import type { CollectionName } from '@/data/schemas/registry'
import { byteLength, isRecord, sameData } from './shared'

const PREFIX = 'sl-admin-draft:v1:'
const MAX_DRAFT_BYTES = 1_500_000

export type StoredDraft = {
  version: 1
  savedAt: number
  data: Record<string, unknown>
  /** Last server-edited timestamp (ISO) the local snapshot was based on. */
  baseUpdatedAt?: string
}

function keyFor(collection: CollectionName, id: string): string {
  return `${PREFIX}${collection}:${id || 'new'}`
}

function removeInvalid(key: string): null {
  try {
    localStorage.removeItem(key)
  } catch {
    // Storage is optional.
  }
  return null
}

export function readDraft(collection: CollectionName, id: string): StoredDraft | null {
  const key = keyFor(collection, id)
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredDraft>
    if (
      parsed.version !== 1
      || typeof parsed.savedAt !== 'number'
      || !Number.isFinite(parsed.savedAt)
      || !isRecord(parsed.data)
      || (parsed.baseUpdatedAt !== undefined && typeof parsed.baseUpdatedAt !== 'string')
    ) return removeInvalid(key)
    if (id && parsed.data.id !== id) return removeInvalid(key)
    return parsed as StoredDraft
  } catch {
    return removeInvalid(key)
  }
}

export function writeDraft(
  collection: CollectionName,
  id: string,
  data: Record<string, unknown>,
  baseUpdatedAt?: string,
): boolean {
  if (!isRecord(data)) return false
  try {
    const payload: StoredDraft = {
      version: 1,
      savedAt: Date.now(),
      data,
      ...(baseUpdatedAt ? { baseUpdatedAt } : {}),
    }
    const serialized = JSON.stringify(payload)
    if (byteLength(serialized) > MAX_DRAFT_BYTES) return false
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
