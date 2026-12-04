import type { CollectionName } from '@/data/schemas/registry'
import { sameData } from './shared'

const PREFIX = 'sl-admin-draft:v1:'

export type StoredDraft = {
  version: 1
  savedAt: number
  data: Record<string, unknown>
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
    return parsed as StoredDraft
  } catch {
    return null
  }
}

export function writeDraft(collection: CollectionName, id: string, data: Record<string, unknown>): void {
  try {
    const payload: StoredDraft = { version: 1, savedAt: Date.now(), data }
    localStorage.setItem(keyFor(collection, id), JSON.stringify(payload))
  } catch {
    // Storage is optional. The editor still works without local recovery.
  }
}

export function clearDraft(collection: CollectionName, id: string): void {
  try {
    localStorage.removeItem(keyFor(collection, id))
  } catch {
    // Ignore unavailable storage.
  }
}

export function draftDiffers(draft: StoredDraft | null, baseline: unknown): draft is StoredDraft {
  return draft !== null && !sameData(draft.data, baseline)
}
