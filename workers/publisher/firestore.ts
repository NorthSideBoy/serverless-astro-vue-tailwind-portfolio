import { SignJWT, importPKCS8 } from 'jose'

export type FirestoreEnv = {
  FIREBASE_PROJECT_ID: string
  FIREBASE_CLIENT_EMAIL: string
  FIREBASE_PRIVATE_KEY: string
}

export const PUBLIC_COLLECTIONS = [
  'siteSettings',
  'siteSections',
  'stackGroups',
  'technologies',
  'experience',
  'projects',
  'education',
  'certifications',
  'articles',
] as const

type DocumentStamp = { name: string; updateTime: string; scheduledFor?: string }

let tokenCache: { key: string; token: string; expiresAt: number } | null = null

const FETCH_TIMEOUT_MS = 10_000
const FETCH_ATTEMPTS = 3

function privateKey(value: string): string {
  return value.replace(/\\n/g, '\n')
}

/** Firestore REST requests get a timeout and retry transient 5xx/network errors. */
async function fetchWithRetry(
  fetcher: typeof fetch,
  input: string,
  init: RequestInit,
): Promise<Response> {
  let lastError: unknown
  for (let attempt = 0; attempt < FETCH_ATTEMPTS; attempt++) {
    try {
      const response = await fetcher(input, {
        ...init,
        signal: init.signal ?? AbortSignal.timeout(FETCH_TIMEOUT_MS),
      })
      if (response.status < 500 || attempt === FETCH_ATTEMPTS - 1) return response
      lastError = new Error(`HTTP_${response.status}`)
    } catch (cause) {
      lastError = cause
      if (attempt === FETCH_ATTEMPTS - 1) throw cause
    }
  }
  throw lastError instanceof Error ? lastError : new Error('FETCH_FAILED')
}

/**
 * Cloudflare runs outside Google Cloud, so the cron has no ambient Google
 * identity. Exchange the read-only service account assertion for an OAuth2
 * access token. The IAM role remains the permission boundary; this scope only
 * lets the Firestore API accept the token.
 */
export async function getAccessToken(env: FirestoreEnv, fetcher: typeof fetch = fetch): Promise<string> {
  const cacheKey = `${env.FIREBASE_PROJECT_ID}:${env.FIREBASE_CLIENT_EMAIL}`
  if (tokenCache && tokenCache.key === cacheKey && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token
  }

  const now = Math.floor(Date.now() / 1000)
  const key = await importPKCS8(privateKey(env.FIREBASE_PRIVATE_KEY), 'RS256')
  const assertion = await new SignJWT({ scope: 'https://www.googleapis.com/auth/datastore' })
    .setProtectedHeader({ alg: 'RS256', typ: 'JWT' })
    .setIssuer(env.FIREBASE_CLIENT_EMAIL)
    .setAudience('https://oauth2.googleapis.com/token')
    .setIssuedAt(now - 30)
    .setExpirationTime(now + 3600)
    .sign(key)

  const response = await fetchWithRetry(fetcher, 'https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }),
  })
  if (!response.ok) throw new Error(`FIRESTORE_TOKEN_${response.status}`)
  const data = await response.json() as { access_token?: unknown; expires_in?: unknown }
  if (typeof data.access_token !== 'string' || !data.access_token) throw new Error('FIRESTORE_TOKEN_INVALID')
  const expiresIn = typeof data.expires_in === 'number' ? data.expires_in : 3600
  tokenCache = { key: cacheKey, token: data.access_token, expiresAt: Date.now() + expiresIn * 1000 }
  return data.access_token
}

function queryBody(collection: string): Record<string, unknown> {
  const fields = [{ fieldPath: '__name__' }]
  // Scheduled articles change public visibility by date without editing the
  // document, so the cron fingerprint needs their scheduled date.
  if (collection === 'articles') fields.push({ fieldPath: 'scheduledFor' })
  const structuredQuery: Record<string, unknown> = {
    from: [{ collectionId: collection }],
    // Only metadata is needed. Firestore still returns name, createTime and
    // updateTime; selecting __name__ avoids reading editorial content or PII.
    select: { fields },
  }
  if (collection === 'reviews') {
    structuredQuery.where = {
      fieldFilter: {
        field: { fieldPath: 'approved' },
        op: 'EQUAL',
        value: { booleanValue: true },
      },
    }
  }
  return { structuredQuery }
}

export async function readCollection(
  collection: string,
  env: FirestoreEnv,
  accessToken: string,
  fetcher: typeof fetch = fetch,
): Promise<DocumentStamp[]> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(env.FIREBASE_PROJECT_ID)}/databases/(default)/documents:runQuery`
  const response = await fetchWithRetry(fetcher, url, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${accessToken}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify(queryBody(collection)),
  })
  if (!response.ok) throw new Error(`FIRESTORE_QUERY_${collection}_${response.status}`)

  const rows = await response.json() as unknown
  if (!Array.isArray(rows)) throw new Error(`FIRESTORE_QUERY_${collection}_INVALID`)

  const stamps: DocumentStamp[] = []
  for (const row of rows) {
    if (!row || typeof row !== 'object') continue
    const document = (row as { document?: unknown }).document
    if (!document || typeof document !== 'object') continue
    const name = (document as { name?: unknown }).name
    const updateTime = (document as { updateTime?: unknown }).updateTime
    const scheduled = (document as { fields?: { scheduledFor?: { stringValue?: unknown } } }).fields?.scheduledFor?.stringValue
    if (typeof name === 'string' && typeof updateTime === 'string') {
      stamps.push({
        name,
        updateTime,
        ...(typeof scheduled === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(scheduled) ? { scheduledFor: scheduled } : {}),
      })
    }
  }
  return stamps
}

/**
 * A fingerprint of every public collection plus approved reviews. Pending
 * reviews and forms are deliberately excluded: they cannot change public HTML.
 */
export async function readContentFingerprint(
  env: FirestoreEnv,
  options: { fetcher?: typeof fetch; accessToken?: string; now?: Date } = {},
): Promise<{ fingerprint: string; checkedAt: string }> {
  const fetcher = options.fetcher ?? fetch
  const accessToken = options.accessToken ?? await getAccessToken(env, fetcher)
  const collections = [...PUBLIC_COLLECTIONS, 'reviews']
  const results = await Promise.all(
    collections.map((collection) => readCollection(collection, env, accessToken, fetcher)),
  )
  const now = options.now ?? new Date()
  const today = now.toISOString().slice(0, 10)
  const lines = results
    .flatMap((stamps, index) => stamps.flatMap((stamp) => {
      const collection = collections[index]
      const base = `${collection}:${stamp.name}:${stamp.updateTime}`
      if (collection === 'articles' && stamp.scheduledFor) {
        const state = stamp.scheduledFor <= today ? 'due' : 'pending'
        return [base, `${collection}:${stamp.name}:schedule:${stamp.scheduledFor}:${state}`]
      }
      return [base]
    }))
    .sort()
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(lines.join('\n')))
  const fingerprint = [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
  return { fingerprint, checkedAt: now.toISOString() }
}
