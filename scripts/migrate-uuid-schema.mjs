#!/usr/bin/env node
/**
 * Migrate the Firestore portfolio from schema v1 (business-key document IDs)
 * to schema v2 (UUID document IDs + `slug` business keys + audit metadata).
 *
 * Usage:
 *   node scripts/migrate-uuid-schema.mjs --export
 *   node scripts/migrate-uuid-schema.mjs --dry-run
 *   node scripts/migrate-uuid-schema.mjs --apply
 *   node scripts/migrate-uuid-schema.mjs --verify
 *   node scripts/migrate-uuid-schema.mjs --rollback .backups/schema-v1-...json
 *
 * The script uses the Firebase CLI OAuth session for Firestore REST writes.
 * It never prints tokens or document contents.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

const PROJECT_ID = process.env.FIREBASE_PROJECT_ID ?? 'northsideboy-portfolio'
const BASE = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(PROJECT_ID)}/databases/(default)/documents`
const BACKUP_DIR = resolve(process.cwd(), '.backups')
const COLLECTIONS = [
  'siteSettings', 'siteSections', 'stackGroups', 'technologies', 'experience',
  'projects', 'education', 'certifications', 'articles', 'reviews', 'forms',
  'adminAudit',
]
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

function fail(message) {
  throw new Error(message)
}

async function accessToken() {
  const path = join(homedir(), '.config/configstore/firebase-tools.json')
  const config = JSON.parse(await readFile(path, 'utf8'))
  const token = config.tokens?.access_token
  if (!token) fail('Firebase CLI token not found. Run `firebase login` first.')
  if (config.tokens?.expires_at && config.tokens.expires_at <= Date.now() + 60_000) {
    fail('Firebase CLI token expired. Run `firebase login` and retry.')
  }
  return token
}

function fromValue(value) {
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

function toValue(input) {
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

function fieldsOf(data) {
  return Object.fromEntries(Object.entries(data).map(([key, value]) => [key, toValue(value)]))
}

function documentPath(collection, id) {
  return `projects/${PROJECT_ID}/databases/(default)/documents/${collection}/${id}`
}

async function readCollection(token, collection) {
  const documents = []
  let pageToken = ''
  for (let page = 0; page < 100; page++) {
    const url = new URL(`${BASE}/${collection}`)
    url.searchParams.set('pageSize', '300')
    if (pageToken) url.searchParams.set('pageToken', pageToken)
    const response = await fetch(url, { headers: { authorization: `Bearer ${token}` } })
    if (!response.ok) fail(`Read ${collection} failed: HTTP ${response.status}`)
    const payload = await response.json()
    for (const document of payload.documents ?? []) {
      const id = document.name.split('/').pop()
      documents.push({
        id,
        data: fromValue({ mapValue: { fields: document.fields ?? {} } }),
        createTime: new Date(document.createTime),
        updateTime: new Date(document.updateTime),
      })
    }
    pageToken = payload.nextPageToken ?? ''
    if (!pageToken) break
  }
  return documents
}

async function readAll(token) {
  const result = {}
  for (const collection of COLLECTIONS) {
    result[collection] = await readCollection(token, collection)
  }
  return result
}

async function commit(token, writes) {
  if (!writes.length) return
  const response = await fetch(`${BASE}:commit`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({ writes }),
  })
  if (!response.ok) {
    fail(`Commit failed: HTTP ${response.status} ${(await response.text()).slice(0, 500)}`)
  }
}

async function writeInChunks(token, writes, chunkSize = 400) {
  for (let index = 0; index < writes.length; index += chunkSize) {
    await commit(token, writes.slice(index, index + chunkSize))
  }
}

function slugify(value) {
  return String(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '')
}

function buildPlan(raw) {
  const mapping = new Map()
  for (const collection of COLLECTIONS) {
    for (const document of raw[collection]) {
      mapping.set(`${collection}/${document.id}`, randomUUID())
    }
  }

  const ref = (collection, oldId) => {
    const value = mapping.get(`${collection}/${oldId}`)
    if (!value) fail(`Missing mapping for ${collection}/${oldId}`)
    return value
  }
  const maybeRef = (collection, oldId) => mapping.get(`${collection}/${oldId}`) ?? null

  const usedSlugs = new Map()
  const uniqueSlug = (collection, candidate, fallback) => {
    const set = usedSlugs.get(collection) ?? new Set()
    let base = slugify(candidate) || slugify(fallback) || 'item'
    let slug = base
    let index = 2
    while (set.has(slug)) slug = `${base}-${index++}`
    set.add(slug)
    usedSlugs.set(collection, set)
    return slug
  }

  const common = (document, data, slug) => ({
    ...data,
    ...(slug ? { slug } : {}),
    id: ref(collectionOf(document), document.id),
    schemaVersion: 2,
    createdAt: data.createdAt instanceof Date ? data.createdAt : document.createTime,
    updatedAt: data.updatedAt instanceof Date ? data.updatedAt : document.updateTime,
  })
  const collectionOf = (document) => document.collection

  const plan = []
  for (const collection of COLLECTIONS) {
    for (const document of raw[collection]) {
      document.collection = collection
      const data = document.data
      const id = mapping.get(`${collection}/${document.id}`)
      let next
      if (collection === 'siteSettings') {
        next = common(document, data, 'main')
      } else if (collection === 'siteSections') {
        next = common(document, data, document.id)
      } else if (collection === 'stackGroups') {
        next = common(document, data, document.id)
      } else if (collection === 'technologies') {
        next = common(document, data, document.id)
        if (next.stackGroupId) next.stackGroupId = ref('stackGroups', next.stackGroupId)
        else delete next.stackGroupId
      } else if (collection === 'experience') {
        next = common(document, data, document.id)
        next.tech = (data.tech ?? []).map((item) => ({
          ...item,
          id: ref('technologies', item.id),
        }))
      } else if (collection === 'projects') {
        next = common(document, data, document.id)
        next.experienceIds = (data.experienceIds ?? []).map((item) => ref('experience', item))
        next.tech = (data.tech ?? []).map((item) => ({
          ...item,
          id: ref('technologies', item.id),
        }))
      } else if (collection === 'education') {
        next = common(document, data, document.id)
      } else if (collection === 'certifications') {
        next = common(
          document,
          { ...data, credentialId: data.credentialId ?? document.id },
          uniqueSlug(collection, `${data.title} ${data.provider}`, document.id),
        )
      } else if (collection === 'articles') {
        const { updatedAt: legacyUpdatedAt, ...rest } = data
        next = common(
          document,
          { ...rest, contentUpdatedAt: data.contentUpdatedAt ?? legacyUpdatedAt },
          document.id,
        )
      } else if (collection === 'reviews') {
        next = {
          ...data,
          id,
          schemaVersion: 2,
          createdAt: data.createdAt instanceof Date ? data.createdAt : document.createTime,
          updatedAt: data.updatedAt instanceof Date ? data.updatedAt : document.updateTime,
          experienceIds: (data.experienceIds ?? []).map((item) => ref('experience', item)),
          projectIds: (data.projectSlugs ?? data.projectIds ?? []).map((item) => ref('projects', item)),
        }
        delete next.projectSlugs
      } else if (collection === 'forms') {
        next = {
          ...data,
          id,
          schemaVersion: 2,
          createdAt: data.createdAt instanceof Date ? data.createdAt : document.createTime,
        }
      } else if (collection === 'adminAudit') {
        const mappedRecord = maybeRef(data.collection, String(data.recordId ?? ''))
        next = {
          ...data,
          id,
          schemaVersion: 2,
          ...(mappedRecord
            ? { recordId: mappedRecord, recordIdLegacy: String(data.recordId) }
            : { recordIdLegacy: String(data.recordId) }),
          at: data.at instanceof Date ? data.at : document.createTime,
        }
      } else {
        fail(`Unknown collection ${collection}`)
      }
      plan.push({ collection, oldId: document.id, id, data: next })
    }
  }
  return { plan, mapping }
}

function assertUniqueSlugs(plan) {
  const seen = new Map()
  for (const item of plan) {
    if (!item.data.slug) continue
    const key = `${item.collection}/${item.data.slug}`
    if (seen.has(key)) fail(`Duplicate slug: ${key}`)
    seen.set(key, item.id)
  }
}

function verifyPlan(plan) {
  for (const item of plan) {
    if (!UUID_RE.test(item.id)) fail(`Invalid UUID for ${item.collection}/${item.oldId}`)
    if (item.data.id !== item.id) fail(`id mismatch for ${item.collection}/${item.oldId}`)
    if (item.data.schemaVersion !== 2) fail(`schemaVersion missing for ${item.collection}/${item.oldId}`)
  }
  assertUniqueSlugs(plan)
}

function describe(plan) {
  const counts = Object.fromEntries(COLLECTIONS.map((collection) => [
    collection,
    plan.filter((item) => item.collection === collection).length,
  ]))
  return counts
}

async function exportBackup(raw) {
  await mkdir(BACKUP_DIR, { recursive: true })
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
  const path = join(BACKUP_DIR, `schema-v1-${timestamp}.json`)
  await writeFile(path, JSON.stringify({
    exportedAt: new Date().toISOString(),
    projectId: PROJECT_ID,
    collections: raw,
  }, null, 2), 'utf8')
  return path
}

async function applyPlan(token, plan, mapping) {
  const writes = []
  for (const item of plan) {
    writes.push({
      update: {
        name: documentPath(item.collection, item.id),
        fields: fieldsOf(item.data),
      },
    })
    writes.push({ delete: documentPath(item.collection, item.oldId) })
  }

  const migrationId = randomUUID()
  const migration = {
    id: migrationId,
    schemaVersion: 2,
    name: 'uuid-schema-v2',
    status: 'done',
    projectId: PROJECT_ID,
    startedAt: new Date().toISOString(),
    finishedAt: new Date().toISOString(),
    counts: describe(plan),
    mapping: Object.fromEntries(mapping),
  }
  writes.push({
    update: {
      name: documentPath('migrations', migrationId),
      fields: fieldsOf(migration),
    },
  })
  await writeInChunks(token, writes)
  return migration
}

async function verifyLive(token) {
  const raw = await readAll(token)
  const ids = new Map()
  for (const collection of COLLECTIONS) {
    if (collection === 'adminAudit' || collection === 'forms' || collection === 'reviews') continue
    ids.set(collection, new Set(raw[collection].map((document) => document.data.id)))
  }
  for (const collection of COLLECTIONS) {
    for (const document of raw[collection]) {
      if (!UUID_RE.test(document.id)) fail(`${collection}/${document.id}: not a UUID`)
      if (document.data.id !== document.id) fail(`${collection}/${document.id}: id mismatch`)
      if (document.data.schemaVersion !== 2) {
        fail(`${collection}/${document.id}: schemaVersion missing`)
      }
    }
  }
  if (raw.siteSettings.length !== 1 || raw.siteSettings[0].data.slug !== 'main') {
    fail('siteSettings must contain exactly one document with slug "main"')
  }
  if (raw.siteSections.length !== 12) fail('siteSections must contain exactly 12 documents')
  const sectionSlugs = raw.siteSections.map((document) => document.data.slug)
  if (new Set(sectionSlugs).size !== 12) fail('siteSections slugs must be unique')
  for (const document of raw.technologies) {
    if (document.data.stackGroupId && !ids.get('stackGroups')?.has(document.data.stackGroupId)) {
      fail(`technologies/${document.id}: dangling stackGroupId`)
    }
  }
  for (const document of raw.projects) {
    for (const id of document.data.experienceIds ?? []) {
      if (!ids.get('experience')?.has(id)) fail(`projects/${document.id}: dangling experienceId`)
    }
    for (const reference of document.data.tech ?? []) {
      if (!ids.get('technologies')?.has(reference.id)) fail(`projects/${document.id}: dangling tech id`)
    }
  }
  for (const document of raw.experience) {
    for (const reference of document.data.tech ?? []) {
      if (!ids.get('technologies')?.has(reference.id)) fail(`experience/${document.id}: dangling tech id`)
    }
  }
  const projectIds = new Set(raw.projects.map((document) => document.data.id))
  for (const review of raw.reviews) {
    for (const id of review.data.experienceIds ?? []) {
      if (!ids.get('experience')?.has(id)) fail(`reviews/${review.id}: dangling experienceId`)
    }
    for (const id of review.data.projectIds ?? []) {
      if (!projectIds.has(id)) fail(`reviews/${review.id}: dangling projectId`)
    }
  }
  return Object.fromEntries(COLLECTIONS.map((collection) => [collection, raw[collection].length]))
}


/**
 * The JSON backup serializes Firestore Timestamps as ISO strings. Restore the
 * audit timestamps as Dates so the rollback writes timestampValue fields, while
 * leaving editorial dates such as `2026-11-02` as strings.
 */
function reviveTimestamps(input, key = '') {
  if (typeof input === 'string') {
    return ['at', 'createdAt', 'updatedAt'].includes(key)
      && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(input)
      ? new Date(input)
      : input
  }
  if (Array.isArray(input)) return input.map((item) => reviveTimestamps(item, key))
  if (input && typeof input === 'object') {
    return Object.fromEntries(
      Object.entries(input).map(([childKey, value]) => [childKey, reviveTimestamps(value, childKey)]),
    )
  }
  return input
}

async function rollback(token, backupPath) {
  const backup = JSON.parse(await readFile(backupPath, 'utf8'))
  const writes = []
  for (const collection of COLLECTIONS) {
    const current = await readCollection(token, collection)
    for (const document of current) {
      writes.push({ delete: documentPath(collection, document.id) })
    }
    for (const document of backup.collections[collection] ?? []) {
      writes.push({
        update: {
          name: documentPath(collection, document.id),
          fields: fieldsOf(reviveTimestamps(document.data)),
        },
      })
    }
  }
  await writeInChunks(token, writes)
  console.log(`Rollback written from ${backupPath}`)
}

async function main() {
  const mode = process.argv[2]
  if (!['--export', '--dry-run', '--apply', '--verify', '--rollback'].includes(mode)) {
    fail('Use --export, --dry-run, --apply, --verify or --rollback <backup>.')
  }
  const token = await accessToken()

  if (mode === '--verify') {
    const counts = await verifyLive(token)
    console.log(JSON.stringify({ verified: true, counts }, null, 2))
    return
  }

  if (mode === '--rollback') {
    const backupPath = process.argv[3]
    if (!backupPath) fail('Missing backup path for --rollback.')
    await rollback(token, backupPath)
    return
  }

  if (mode === '--apply') {
    const migrations = await readCollection(token, 'migrations')
    if (migrations.some((document) => document.data.name === 'uuid-schema-v2' && document.data.status === 'done')) {
      fail('Migration uuid-schema-v2 was already applied. Use --verify or a new migration name.')
    }
  }

  const raw = await readAll(token)
  const backupPath = await exportBackup(raw)
  const { plan, mapping } = buildPlan(raw)
  verifyPlan(plan)
  const counts = describe(plan)

  if (mode === '--export') {
    console.log(JSON.stringify({ exported: backupPath, counts }, null, 2))
    return
  }

  if (mode === '--dry-run') {
    const planPath = join(BACKUP_DIR, `schema-v2-plan-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
    await writeFile(planPath, JSON.stringify(plan, null, 2), 'utf8')
    console.log(JSON.stringify({
      dryRun: true,
      backup: backupPath,
      plan: planPath,
      counts,
      sample: plan.slice(0, 3).map((item) => ({
        collection: item.collection,
        oldId: item.oldId,
        id: item.id,
        slug: item.data.slug,
        keys: Object.keys(item.data).sort(),
      })),
    }, null, 2))
    return
  }

  const migration = await applyPlan(token, plan, mapping)
  console.log(JSON.stringify({
    applied: true,
    backup: backupPath,
    counts,
    migrationId: migration.id,
  }, null, 2))
  const verified = await verifyLive(token)
  console.log(JSON.stringify({ verified: true, counts: verified }, null, 2))
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error)
  process.exit(1)
})
