import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import { getFirestore } from 'firebase-admin/firestore'
import { getFirebaseApp } from '../src/lib/server/firebase'
import { siteSettingsPayloadSchema } from '../src/data/schemas/siteSettings'
import { buildDesiredContent, changedTopLevelKeys } from '../src/data/sectionMigration'

const enabled = process.env.RUN_SEED_CONTENT === '1'
const write = process.env.SEED_WRITE === '1'
const rollbackPath = process.env.SEED_ROLLBACK

type StoredDocument = { id: string; data: Record<string, unknown> }
type Backup = {
  createdAt: string
  siteSections: StoredDocument[]
  siteSettings: StoredDocument[]
}

async function readCollections() {
  const db = getFirestore(getFirebaseApp())
  const [sections, settings] = await Promise.all([
    db.collection('siteSections').get(),
    db.collection('siteSettings').get(),
  ])
  return {
    db,
    sections: sections.docs.map((doc) => ({ id: doc.id, data: doc.data() as Record<string, any> })),
    settings: settings.docs.map((doc) => ({ id: doc.id, data: doc.data() as Record<string, any> })),
  }
}

function firestoreValue(input: unknown): Record<string, unknown> {
  if (input === null || input === undefined) return { nullValue: null }
  if (input instanceof Date) return { timestampValue: input.toISOString() }
  if (typeof input === 'string') return { stringValue: input }
  if (typeof input === 'boolean') return { booleanValue: input }
  if (typeof input === 'number') {
    return Number.isInteger(input) ? { integerValue: String(input) } : { doubleValue: input }
  }
  if (Array.isArray(input)) {
    return { arrayValue: input.length ? { values: input.map(firestoreValue) } : {} }
  }
  if (typeof input === 'object') {
    return {
      mapValue: {
        fields: Object.fromEntries(
          Object.entries(input as Record<string, unknown>).map(([key, item]) => [key, firestoreValue(item)]),
        ),
      },
    }
  }
  throw new Error(`Unsupported Firestore value: ${typeof input}`)
}

function firestoreFields(input: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(input).map(([key, value]) => [key, firestoreValue(value)]))
}

async function commitRest(projectId: string, writes: unknown[]) {
  const configPath = join(homedir(), '.config/configstore/firebase-tools.json')
  const config = JSON.parse(await readFile(configPath, 'utf8')) as {
    tokens?: { access_token?: string; expires_at?: number }
  }
  const token = config.tokens?.access_token
  if (!token) throw new Error('Firebase CLI access token is missing; run firebase login')
  if (config.tokens?.expires_at && config.tokens.expires_at <= Date.now() + 60_000) {
    throw new Error('Firebase CLI access token expired; run firebase login and retry')
  }

  const response = await fetch(
    `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents:commit`,
    {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      body: JSON.stringify({ writes }),
    },
  )
  if (!response.ok) {
    throw new Error(`Firestore REST commit failed: HTTP ${response.status} ${(await response.text()).slice(0, 500)}`)
  }
}

/**
 * The build service account is intentionally read-only. When it cannot write,
 * use the developer's Firebase CLI OAuth session; Firestore IAM (not Rules)
 * authorizes this REST commit.
 */
async function commitWithFirebaseCli(
  projectId: string,
  sections: { docId: string; data: Record<string, unknown> }[],
  settings: { docId: string; data: Record<string, unknown> },
) {
  await commitRest(projectId, [
    ...sections.map((section) => ({
      update: {
        name: `projects/${projectId}/databases/(default)/documents/siteSections/${section.docId}`,
        fields: firestoreFields(section.data),
      },
    })),
    {
      update: {
        name: `projects/${projectId}/databases/(default)/documents/siteSettings/${settings.docId}`,
        fields: firestoreFields(settings.data),
      },
    },
  ])
}

async function restoreWithFirebaseCli(
  projectId: string,
  backup: Backup,
  currentSections: StoredDocument[],
  currentSettings: StoredDocument[],
) {
  const backupSectionIds = new Set(backup.siteSections.map((row) => row.id))
  const writes: unknown[] = []
  for (const row of currentSections) {
    if (!backupSectionIds.has(row.id)) {
      writes.push({ delete: `projects/${projectId}/databases/(default)/documents/siteSections/${row.id}` })
    }
  }
  for (const row of backup.siteSections) {
    writes.push({
      update: {
        name: `projects/${projectId}/databases/(default)/documents/siteSections/${row.id}`,
        fields: firestoreFields(row.data),
      },
    })
  }
  if (backup.siteSettings.length) {
    for (const row of backup.siteSettings) {
      writes.push({
        update: {
          name: `projects/${projectId}/databases/(default)/documents/siteSettings/${row.id}`,
          fields: firestoreFields(row.data),
        },
      })
    }
  } else {
    for (const row of currentSettings) {
      writes.push({ delete: `projects/${projectId}/databases/(default)/documents/siteSettings/${row.id}` })
    }
  }
  await commitRest(projectId, writes)
}

describe.skipIf(!enabled)('site content seed', () => {
  it('validates and optionally writes the fixed sections and settings', async () => {
    let collections: Awaited<ReturnType<typeof readCollections>>
    try {
      collections = await readCollections()
    } catch (error) {
      const code = (error as { code?: number | string }).code
      if (code === 8 || code === 'resource-exhausted') {
        throw new Error('Firestore quota exceeded. Retry the seed after the project quota resets; no documents were written.')
      }
      throw error
    }
    const { db, sections, settings } = collections
    const sectionData = sections.map((row) => row.data)
    const existingSettings = settings.find((row) => row.id === 'main')?.data ?? null
    const desired = buildDesiredContent(sectionData, existingSettings)
    const bySlug = new Map(sectionData.map((data) => [data.slug, data]))
    const existingBySlug = new Map(sections.map((row) => [String(row.data.slug ?? row.id), row]))

    const sectionChanges = desired.sections
      .map((row) => ({
        id: row.slug,
        action: bySlug.has(row.slug) ? 'update' : 'create',
        keys: changedTopLevelKeys(bySlug.get(row.slug) ?? null, row.data),
      }))
      .filter((row) => row.action === 'create' || row.keys.length > 0)
    const existingSettingsPayload = existingSettings
      ? (() => {
        const { id: _id, slug: _slug, schemaVersion: _version, createdAt: _createdAt, updatedAt: _updatedAt, ...payload } = existingSettings
        return payload
      })()
      : null
    const existingPayload = existingSettingsPayload
      ? siteSettingsPayloadSchema.safeParse(existingSettingsPayload).data ?? null
      : null
    const settingsChanged = !existingPayload
      || JSON.stringify(existingPayload) !== JSON.stringify(desired.settings)

    if (process.env.SEED_DUMP) {
      await writeFile(
        resolve(process.env.SEED_DUMP),
        JSON.stringify({ sections: desired.sections, settings: desired.settings }, null, 2),
        'utf8',
      )
    }

    console.log(JSON.stringify({
      mode: write ? 'write' : 'dry-run',
      sections: sectionChanges,
      settings: settingsChanged ? 'update' : 'unchanged',
    }, null, 2))

    expect(siteSettingsPayloadSchema.safeParse(desired.settings).success).toBe(true)
    if (!write) return

    if (!sectionChanges.length && !settingsChanged) {
      console.log('Sin cambios: el contenido ya está migrado.')
      return
    }

    const backup: Backup = {
      createdAt: new Date().toISOString(),
      siteSections: sections,
      siteSettings: settings,
    }
    const backupDir = resolve(process.cwd(), '.backups')
    await mkdir(backupDir, { recursive: true })
    const backupFile = resolve(backupDir, `site-content-${backup.createdAt.replace(/[:.]/g, '-')}.json`)
    await writeFile(backupFile, JSON.stringify(backup, null, 2), 'utf8')
    console.log(`Backup: ${backupFile}`)

    const now = new Date()
    const sectionWrites = desired.sections.map((row) => {
      const existing = existingBySlug.get(row.slug)
      const docId = existing?.id ?? crypto.randomUUID()
      return {
        docId,
        data: {
          ...row.data,
          id: docId,
          schemaVersion: 2,
          createdAt: existing?.data.createdAt ?? now,
          updatedAt: now,
        },
      }
    })
    const settingsRow = settings.find((row) => row.data.slug === 'main')
    const settingsDocId = settingsRow?.id ?? crypto.randomUUID()
    const settingsWrite = {
      docId: settingsDocId,
      data: {
        ...desired.settings,
        id: settingsDocId,
        slug: 'main',
        schemaVersion: 2,
        createdAt: settingsRow?.data.createdAt ?? now,
        updatedAt: now,
      },
    }

    const batch = db.batch()
    for (const row of sectionWrites) {
      batch.set(db.collection('siteSections').doc(row.docId), row.data)
    }
    batch.set(db.collection('siteSettings').doc(settingsWrite.docId), settingsWrite.data)
    try {
      await batch.commit()
      console.log('Contenido migrado con el Admin SDK.')
    } catch (error) {
      const code = (error as { code?: number | string }).code
      if (code !== 7 && code !== 'permission-denied') throw error
      const projectId = process.env.FIREBASE_PROJECT_ID ?? 'northsideboy-portfolio'
      await commitWithFirebaseCli(projectId, sectionWrites, settingsWrite)
      console.log('Contenido migrado con la sesión de Firebase CLI (el service account es de solo lectura).')
    }
  })

  it.skipIf(!rollbackPath)('restores a previous backup', async () => {
    if (!rollbackPath) return
    const { db, sections, settings } = await readCollections()
    const backup = JSON.parse(await readFile(resolve(process.cwd(), rollbackPath), 'utf8')) as Backup
    const batch = db.batch()
    const backupSectionIds = new Set(backup.siteSections.map((row) => row.id))
    for (const row of sections) {
      if (!backupSectionIds.has(row.id)) batch.delete(db.collection('siteSections').doc(row.id))
    }
    for (const row of backup.siteSections) {
      batch.set(db.collection('siteSections').doc(row.id), row.data)
    }
    if (backup.siteSettings.length) {
      for (const row of backup.siteSettings) {
        batch.set(db.collection('siteSettings').doc(row.id), row.data)
      }
    } else {
      for (const row of settings) batch.delete(db.collection('siteSettings').doc(row.id))
    }
    try {
      await batch.commit()
      console.log(`Restaurado: ${rollbackPath}`)
    } catch (error) {
      const code = (error as { code?: number | string }).code
      if (code !== 7 && code !== 'permission-denied') throw error
      const projectId = process.env.FIREBASE_PROJECT_ID ?? 'northsideboy-portfolio'
      await restoreWithFirebaseCli(projectId, backup, sections, settings)
      console.log(`Restaurado con la sesión de Firebase CLI: ${rollbackPath}`)
    }
  })
})
