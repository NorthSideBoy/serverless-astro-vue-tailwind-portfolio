import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { isDeepStrictEqual } from 'node:util'
import { it } from 'vitest'
import { withAiChapter, type AiCollections } from '../src/lib/server/aiMigration'
import { normalizeLegacyEditorialDocument } from '../src/data/schemas/legacy'
import { parseCollection } from '../src/data/schemas/registry'
import { sectionIds } from '../src/data/schemas/siteSection'
import { baseUrlFor, commitWrites, documentPath, fieldsOf, firebaseAccessToken, fromValue, listDocuments } from '../scripts/firestore-rest.mjs'

const collections = ['siteSettings', 'siteSections', 'stackGroups', 'technologies'] as const
type Stored = { name: string; fields: Record<string, unknown>; updateTime: string }
type Change = { name: string; fields: Record<string, unknown>; before?: Stored }
const project = process.env.FIREBASE_PROJECT_ID ?? 'northsideboy-portfolio'

// A single commit creates the chapter, stack and associated copy together.
// Only touch the updated fields on existing documents, preserving legacy keys.
it.skipIf(process.env.RUN_AI_MIGRATION !== '1')('prepares the bilingual AI chapter', async () => {
  const base = baseUrlFor(project)
  const token = await firebaseAccessToken()
  const rollback = process.env.AI_ROLLBACK
  if (rollback) {
    const { changes, stamp } = JSON.parse(await readFile(rollback, 'utf8')) as { changes: Change[]; stamp: string }
    const writes = await Promise.all(changes.map(async row => {
      if (!collections.some(key => row.name.startsWith(documentPath(project, key, '')))) throw new Error('Wrong project or collection')
      const response = await fetch(`${base}/${row.name.split('/documents/')[1]}`, { headers: { authorization: `Bearer ${token}` } })
      if (!response.ok) throw new Error(`Read failed: ${response.status}`)
      const current = await response.json() as Stored
      if ((fromValue(current.fields.updatedAt) as Date).toISOString() !== stamp) throw new Error(`Changed since migration: ${row.name}`)
      const currentDocument = { updateTime: current.updateTime }
      return row.before
        ? { update: { name: row.name, fields: row.before.fields }, currentDocument }
        : { delete: row.name, currentDocument }
    }))
    if (process.env.AI_WRITE === '1') await commitWrites(base, token, writes)
    console.log(`Rollback: ${writes.length} documents`)
    return
  }

  const stored = new Map<string, Stored>()
  const rawData = new Map<string, Record<string, unknown>>()
  const source = Object.fromEntries(await Promise.all(collections.map(async key => {
    const rows: Stored[] = await listDocuments(base, token, key)
    const docs = rows.map(row => {
      stored.set(row.name, row)
      const data = Object.fromEntries(Object.entries(row.fields).map(([field, value]) => {
        const decoded = fromValue(value)
        return [field, decoded instanceof Date ? decoded.toISOString() : decoded]
      }))
      rawData.set(row.name, data)
      if (documentPath(project, key, data.id) !== row.name) throw new Error(`ID mismatch: ${row.name}`)
      return normalizeLegacyEditorialDocument(key, data)
    })
    return [key, parseCollection(key, docs)]
  }))) as AiCollections
  const desired = withAiChapter(source)
  if (desired.siteSections.length !== sectionIds.length ||
      new Set(desired.siteSections.map(row => row.sectionId)).size !== sectionIds.length) {
    throw new Error('Unexpected fixed sections')
  }
  const now = new Date()
  const changes: Change[] = []
  for (const key of collections) {
    if (new Set(desired[key].map(row => row.id)).size !== desired[key].length) throw new Error(`Duplicate ID: ${key}`)
    for (const row of desired[key]) {
      const name = documentPath(project, key, row.id)
      const before = stored.get(name)
      const previous = source[key].find(old => old.id === row.id)
      const raw = rawData.get(name)
      const desiredRole = 'identity' in row ? row.identity.role : undefined
      const roleNeedsUpgrade = key === 'siteSettings' && desiredRole !== undefined
        && !isDeepStrictEqual((raw?.identity as Record<string, unknown> | undefined)?.role, desiredRole)
      if (isDeepStrictEqual(previous, row) && !roleNeedsUpgrade) continue
      const patch = !before ? { ...row, createdAt: now }
        : 'identity' in row ? { identity: { ...fromValue(before.fields.identity), role: row.identity.role } }
        : 'copy' in row ? { copy: row.copy } : null
      if (!patch) throw new Error(`Unexpected update: ${name}`)
      changes.push({ name, before, fields: fieldsOf({ ...patch, updatedAt: now }) })
    }
  }
  const write = process.env.AI_WRITE === '1'
  console.log(write ? 'Apply' : 'Dry run', changes.map(row => `${row.before ? 'update' : 'create'} ${row.name.split('/documents/')[1]}`))
  if (!write || !changes.length) return
  await mkdir('.backups', { recursive: true })
  const file = `.backups/ai-${now.getTime()}.json`
  await writeFile(file, JSON.stringify({ stamp: now.toISOString(), changes }), { flag: 'wx', mode: 0o600 })
  console.log(`Backup: ${file}`)
  await commitWrites(base, token, changes.map(({ name, fields, before }) => ({
    update: { name, fields },
    ...(before ? { updateMask: { fieldPaths: Object.keys(fields) } } : {}),
    currentDocument: before ? { updateTime: before.updateTime } : { exists: false },
  })))
}, 30000)
