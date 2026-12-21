export const COLLECTIONS = [
  'siteSettings', 'siteSections', 'stackGroups', 'technologies', 'experience',
  'projects', 'education', 'certifications', 'articles', 'reviews',
] as const

export type FirestoreValue = {
  stringValue?: string
  booleanValue?: boolean
  integerValue?: string
  doubleValue?: number
  timestampValue?: string
  nullValue?: string
  mapValue?: { fields?: Record<string, FirestoreValue> }
  arrayValue?: { values?: FirestoreValue[] }
  [key: string]: unknown
}

export type FirestoreDocument = {
  name: string
  updateTime?: string
  fields?: Record<string, FirestoreValue>
}

const FIRESTORE_TIMEOUT_MS = 10_000
const FIRESTORE_ATTEMPTS = 3

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function fetchWithRetry(
  fetcher: typeof fetch,
  input: URL,
  init: RequestInit = {},
  attempts = FIRESTORE_ATTEMPTS,
): Promise<Response> {
  let lastError: unknown
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetcher(input, {
        ...init,
        signal: init.signal ?? AbortSignal.timeout(FIRESTORE_TIMEOUT_MS),
      })
      if (response.status === 429 || response.status >= 500) {
        lastError = new Error(`FIRESTORE_${response.status}`)
        if (attempt < attempts - 1) {
          await wait(250 * 2 ** attempt)
          continue
        }
      }
      return response
    } catch (cause) {
      lastError = cause
      if (attempt < attempts - 1) {
        await wait(250 * 2 ** attempt)
        continue
      }
    }
  }
  throw lastError instanceof Error ? lastError : new Error('FIRESTORE_UNAVAILABLE')
}

function containsPath(value: FirestoreValue, path: string): boolean {
  if (value.stringValue === path) return true
  if (value.mapValue?.fields && Object.values(value.mapValue.fields).some((item) => containsPath(item, path))) return true
  return Boolean(value.arrayValue?.values?.some((item) => containsPath(item, path)))
}

function documentPath(name: string): string {
  const marker = '/documents/'
  const index = name.indexOf(marker)
  return index >= 0 ? name.slice(index + marker.length) : name
}

function collectionOf(name: string): string {
  return documentPath(name).split('/')[0] ?? ''
}

/** Read every editorial document, including drafts and reviews. */
async function listDocuments(
  projectId: string,
  token: string,
  fetcher: typeof fetch,
): Promise<FirestoreDocument[]> {
  const documents: FirestoreDocument[] = []
  for (const collection of COLLECTIONS) {
    let pageToken = ''
    for (let page = 0; page < 100; page++) {
      const url = new URL(`https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${collection}`)
      url.searchParams.set('pageSize', '100')
      if (pageToken) url.searchParams.set('pageToken', pageToken)
      const response = await fetchWithRetry(fetcher, url, { headers: { authorization: `Bearer ${token}` } })
      if (!response.ok) throw new Error('REFERENCE_CHECK_FAILED')
      const data = await response.json() as {
        documents?: FirestoreDocument[]
        nextPageToken?: string
      }
      documents.push(...(data.documents ?? []))
      pageToken = data.nextPageToken ?? ''
      if (!pageToken) break
      if (page === 99) throw new Error('REFERENCE_CHECK_FAILED')
    }
  }
  return documents
}

export type ReferenceScan = {
  references: string[]
  documents: FirestoreDocument[]
}

/** Read the editorial graph once and return both the matching paths and the
 * documents, so rename/replace can rewrite without a second full scan. */
export async function scanReferences(
  path: string,
  projectId: string,
  token: string,
  fetcher: typeof fetch = fetch,
): Promise<ReferenceScan> {
  const documents = await listDocuments(projectId, token, fetcher)
  return {
    documents,
    references: documents
      .filter((document) => Object.values(document.fields ?? {}).some((value) => containsPath(value, path)))
      .map((document) => documentPath(document.name)),
  }
}

/** Check the complete current editorial graph, including drafts and reviews.
 * Fail closed on a denied, truncated or unavailable Firestore read. */
export async function findReferences(
  path: string,
  projectId: string,
  token: string,
  fetcher: typeof fetch = fetch,
): Promise<string[]> {
  return (await scanReferences(path, projectId, token, fetcher)).references
}

function rewriteValue(value: FirestoreValue, from: string, to: string): {
  value: FirestoreValue
  changed: boolean
} {
  if (value.stringValue === from) {
    return { value: { ...value, stringValue: to }, changed: true }
  }
  if (value.mapValue?.fields) {
    let changed = false
    const fields: Record<string, FirestoreValue> = {}
    for (const [key, child] of Object.entries(value.mapValue.fields)) {
      const result = rewriteValue(child, from, to)
      fields[key] = result.value
      changed ||= result.changed
    }
    return { value: { ...value, mapValue: { ...value.mapValue, fields } }, changed }
  }
  if (value.arrayValue?.values) {
    let changed = false
    const values = value.arrayValue.values.map((child) => {
      const result = rewriteValue(child, from, to)
      changed ||= result.changed
      return result.value
    })
    return { value: { ...value, arrayValue: { ...value.arrayValue, values } }, changed }
  }
  return { value, changed: false }
}

function rewriteDocument(document: FirestoreDocument, from: string, to: string): {
  fields: Record<string, FirestoreValue>
  changed: string[]
} {
  const fields = structuredClone(document.fields ?? {})
  const changed: string[] = []
  for (const [field, value] of Object.entries(fields)) {
    const result = rewriteValue(value, from, to)
    fields[field] = result.value
    if (result.changed) changed.push(field)
  }

  // Firestore Rules return an approved review to pending when its editorial
  // photo changes. Mirror that rule so a reference rewrite is not rejected.
  if (collectionOf(document.name) === 'reviews'
    && changed.includes('author')
    && fields.approved?.booleanValue === true) {
    fields.approved = { ...fields.approved, booleanValue: false }
    if (!changed.includes('approved')) changed.push('approved')
  }
  return { fields, changed }
}

async function patchDocument(
  document: FirestoreDocument,
  fields: Record<string, FirestoreValue>,
  changed: string[],
  token: string,
  fetcher: typeof fetch,
): Promise<void> {
  const url = new URL(`https://firestore.googleapis.com/v1/${document.name}`)
  for (const field of changed) url.searchParams.append('updateMask.fieldPaths', field)
  if (document.updateTime) url.searchParams.set('currentDocument.updateTime', document.updateTime)
  const response = await fetchWithRetry(fetcher, url, {
    method: 'PATCH',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ fields }),
  })
  if (!response.ok) {
    const error = new Error(`REFERENCE_UPDATE_${response.status}`)
    ;(error as Error & { status?: number }).status = response.status
    throw error
  }
}

/** Replace every exact string reference to an object path. The operation is
 * not a Firestore transaction: documents are patched one by one with an
 * update-time precondition, and the caller keeps both R2 objects until the
 * whole rewrite succeeds. */
export async function rewriteReferences(
  path: string,
  replacement: string,
  projectId: string,
  token: string,
  fetcher: typeof fetch = fetch,
  documents?: FirestoreDocument[],
): Promise<{ updated: string[]; failed: string[] }> {
  const currentDocuments = documents ?? await listDocuments(projectId, token, fetcher)
  const updated: string[] = []
  const failed: string[] = []

  for (const document of currentDocuments) {
    if (!Object.values(document.fields ?? {}).some((value) => containsPath(value, path))) continue
    let current = document
    let success = false

    for (let attempt = 0; attempt < 3 && !success; attempt++) {
      if (attempt > 0) {
        const response = await fetchWithRetry(fetcher, new URL(`https://firestore.googleapis.com/v1/${document.name}`), {
          headers: { authorization: `Bearer ${token}` },
        })
        if (response.status === 404) {
          success = true
          break
        }
        if (!response.ok) break
        current = await response.json() as FirestoreDocument
        if (!Object.values(current.fields ?? {}).some((value) => containsPath(value, path))) {
          success = true
          break
        }
      }

      const result = rewriteDocument(current, path, replacement)
      if (!result.changed.length) {
        success = true
        break
      }
      try {
        await patchDocument(current, result.fields, result.changed, token, fetcher)
        success = true
      } catch (cause) {
        const status = (cause as Error & { status?: number }).status
        if (status === 404) {
          success = true
          break
        }
        if (status !== 409 && status !== 412) break
      }
    }

    if (success) updated.push(documentPath(document.name))
    else failed.push(documentPath(document.name))
  }

  return { updated, failed }
}
