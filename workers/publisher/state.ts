export type PublishState = {
  fingerprint: string | null
  checkedAt: string | null
  lastBuildAt: string | null
  lastBuildId: string | null
  lastReason: string | null
}

/** The subset of KVNamespace used here, kept local so the site type-check stays DOM-only. */
export interface PublisherKv {
  get(key: string, type: 'json'): Promise<unknown>
  get(key: string): Promise<string | null>
  put(key: string, value: string): Promise<void>
}

export const EMPTY_STATE: PublishState = {
  fingerprint: null,
  checkedAt: null,
  lastBuildAt: null,
  lastBuildId: null,
  lastReason: null,
}

const STATE_KEY = 'publish-state'

function stringOrNull(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

export async function readState(kv: PublisherKv): Promise<PublishState> {
  const stored = await kv.get(STATE_KEY, 'json')
  if (!stored || typeof stored !== 'object') return { ...EMPTY_STATE }
  const record = stored as Record<string, unknown>
  return {
    fingerprint: stringOrNull(record.fingerprint),
    checkedAt: stringOrNull(record.checkedAt),
    lastBuildAt: stringOrNull(record.lastBuildAt),
    lastBuildId: stringOrNull(record.lastBuildId),
    lastReason: stringOrNull(record.lastReason),
  }
}

export async function writeState(kv: PublisherKv, state: PublishState): Promise<void> {
  await kv.put(STATE_KEY, JSON.stringify(state))
}
