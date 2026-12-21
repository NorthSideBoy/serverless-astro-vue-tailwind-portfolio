/**
 * Shared Firestore REST helpers for the maintenance migration scripts.
 *
 * These scripts use the Firebase CLI OAuth session against Firestore Standard.
 * They never print tokens or document contents.
 */
import { readFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'

export function fail(message) {
  throw new Error(message)
}

export async function firebaseAccessToken(options = {}) {
  const path = join(homedir(), '.config/configstore/firebase-tools.json')
  const config = JSON.parse(await readFile(path, 'utf8'))
  const token = config.tokens?.access_token
  if (!token) {
    fail(options.missing ?? 'Firebase CLI token not found. Run `firebase login` first.')
  }
  if (config.tokens?.expires_at && config.tokens.expires_at <= Date.now() + 60_000) {
    fail(options.expired ?? 'Firebase CLI token expired. Run `firebase login` and retry.')
  }
  return token
}

export function baseUrlFor(projectId) {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents`
}

export function documentPath(projectId, collection, id) {
  return `projects/${projectId}/databases/(default)/documents/${collection}/${id}`
}

export function fromValue(value) {
  if (!value || typeof value !== 'object') return value
  if ('nullValue' in value) return null
  if ('stringValue' in value) return value.stringValue
  if ('booleanValue' in value) return value.booleanValue
  if ('integerValue' in value) return Number(value.integerValue)
  if ('doubleValue' in value) return value.doubleValue
  if ('timestampValue' in value) return new Date(value.timestampValue)
  if ('mapValue' in value) {
    return Object.fromEntries(
      Object.entries(value.mapValue?.fields ?? {}).map(([key, item]) => [key, fromValue(item)]),
    )
  }
  if ('arrayValue' in value) {
    return (value.arrayValue?.values ?? []).map(fromValue)
  }
  if ('bytesValue' in value) return value.bytesValue
  if ('referenceValue' in value) return value.referenceValue
  return value
}

export function toValue(input) {
  if (input === null || input === undefined) return { nullValue: null }
  if (input instanceof Date) return { timestampValue: input.toISOString() }
  if (typeof input === 'string') return { stringValue: input }
  if (typeof input === 'boolean') return { booleanValue: input }
  if (typeof input === 'number') {
    return Number.isInteger(input)
      ? { integerValue: String(input) }
      : { doubleValue: input }
  }
  if (Array.isArray(input)) {
    return { arrayValue: input.length ? { values: input.map(toValue) } : {} }
  }
  if (typeof input === 'object') {
    return {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(input).map(([key, value]) => [key, toValue(value)]),
        ),
      },
    }
  }
  fail(`Unsupported value type: ${typeof input}`)
}

export function fieldsOf(data) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, toValue(value)]))
}

export async function listDocuments(base, token, collection, options = {}) {
  const pageSize = options.pageSize ?? 300
  const maxPages = options.maxPages ?? 100
  const documents = []
  let pageToken = ''
  for (let page = 0; page < maxPages; page++) {
    const url = new URL(`${base}/${collection}`)
    url.searchParams.set('pageSize', String(pageSize))
    if (pageToken) url.searchParams.set('pageToken', pageToken)
    const response = await fetch(url, { headers: { authorization: `Bearer ${token}` } })
    if (!response.ok) fail(`Read ${collection} failed: HTTP ${response.status}`)
    const payload = await response.json()
    documents.push(...(payload.documents ?? []))
    pageToken = payload.nextPageToken ?? ''
    if (!pageToken) break
  }
  return documents
}

export async function commitWrites(base, token, writes, options = {}) {
  const chunkSize = options.chunkSize ?? 400
  for (let index = 0; index < writes.length; index += chunkSize) {
    const response = await fetch(`${base}:commit`, {
      method: 'POST',
      headers: {
        authorization: `Bearer ${token}`,
        'content-type': 'application/json',
      },
      body: JSON.stringify({ writes: writes.slice(index, index + chunkSize) }),
    })
    if (!response.ok) {
      fail(`Commit failed: HTTP ${response.status} ${(await response.text()).slice(0, 500)}`)
    }
  }
}
