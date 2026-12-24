#!/usr/bin/env node
/**
 * Remove redundant editorial slugs from Firestore Standard (default).
 * Does not touch articles, reviews, forms, audit or migration records.
 *
 * Run during a publication/CMS pause, after testing the new build:
 *   node --env-file-if-exists=.env scripts/remove-redundant-slugs.mjs --dry-run
 *   node --env-file-if-exists=.env scripts/remove-redundant-slugs.mjs --apply
 *   node --env-file-if-exists=.env scripts/remove-redundant-slugs.mjs --verify
 *
 * --apply saves an untracked backup in .backups/ BEFORE writing. A failed
 * batch stops immediately; use --rollback <backup-file> to restore fields.
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import {
  baseUrlFor,
  commitWrites,
  fail,
  firebaseAccessToken,
  listDocuments,
} from './firestore-rest.mjs'

const projectId = process.env.FIREBASE_PROJECT_ID ?? 'northsideboy-portfolio'
const base = baseUrlFor(projectId)
export const collections = [
  'siteSettings', 'siteSections', 'stackGroups', 'technologies',
  'experience', 'projects', 'education', 'certifications',
]
const sectionIds = new Set([
  'hero', 'about', 'services', 'skills', 'stack', 'ai', 'experience',
  'projects', 'education', 'certifications', 'blog', 'reviews', 'contact',
])

async function accessToken() {
  return firebaseAccessToken({
    missing: 'Sign in with firebase login before running this migration.',
    expired: 'Firebase CLI session expired. Run firebase login again.',
  })
}

async function readAll(token) {
  return Object.fromEntries(
    await Promise.all(collections.map(async (collection) => [
      collection,
      await listDocuments(base, token, collection),
    ])),
  )
}

export function planChanges(snapshot) {
  if (snapshot.siteSettings?.length !== 1) fail('Expected exactly one siteSettings document.')
  // Accept the pre-AI snapshot only when the missing section is AI.
  const hasAi = snapshot.siteSections?.some(({ fields }) =>
    (fields.sectionId ?? fields.slug)?.stringValue === 'ai')
  if (snapshot.siteSections?.length !== sectionIds.size - (hasAi ? 0 : 1)) fail('Incomplete siteSections collection.')
  const seen = new Set()
  const changes = []
  for (const collection of collections) {
    if (!Array.isArray(snapshot[collection])) fail(`Collection ${collection} is missing.`)
    for (const document of snapshot[collection]) {
      const fields = document.fields ?? {}
      if (fields.id?.stringValue !== document.name.split('/').at(-1)) {
        fail(`Document ID mismatch: ${document.name}`)
      }
      if (collection === 'siteSections') {
        const sectionId = fields.sectionId?.stringValue ?? fields.slug?.stringValue
        if (!sectionIds.has(sectionId) || seen.has(sectionId)) fail(`Invalid section ID: ${document.name}`)
        if (fields.sectionId && fields.slug && fields.sectionId.stringValue !== fields.slug.stringValue) {
          fail(`Conflicting section keys: ${document.name}`)
        }
        seen.add(sectionId)
        if (fields.slug || !fields.sectionId) {
          changes.push({ collection, document, sectionId })
        }
      } else if (fields.slug) {
        changes.push({ collection, document })
      }
    }
  }
  return changes
}

function writeFor({ document, sectionId }) {
  const fields = sectionId ? { sectionId: { stringValue: sectionId } } : {}
  return {
    update: { name: document.name, fields },
    updateMask: { fieldPaths: sectionId ? ['slug', 'sectionId'] : ['slug'] },
    currentDocument: { updateTime: document.updateTime },
  }
}

async function commit(token, writes) {
  await commitWrites(base, token, writes)
}

async function backup(snapshot) {
  const directory = resolve('.backups')
  await mkdir(directory, { recursive: true, mode: 0o700 })
  const file = join(directory, `redundant-slugs-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  await writeFile(file, JSON.stringify({ projectId, snapshot }, null, 2), { flag: 'wx', mode: 0o600 })
  return file
}

async function rollback(token, file) {
  const saved = JSON.parse(await readFile(resolve(file), 'utf8'))
  if (saved.projectId !== projectId) fail('Backup belongs to a different Firebase project.')
  const before = planChanges(saved.snapshot)
  const current = await readAll(token)
  const writes = before.flatMap(({ collection, document }) => {
    const row = current[collection].find((entry) => entry.name === document.name)
    if (!row) fail(`Document disappeared: ${document.name}`)
    const fields = document.fields ?? {}
    const currentFields = row.fields ?? {}
    const withoutKeys = (data) => Object.fromEntries(
      Object.entries(data).filter(([key]) => key !== 'slug' && key !== 'sectionId'),
    )
    if (JSON.stringify(withoutKeys(fields)) !== JSON.stringify(withoutKeys(currentFields))) {
      fail(`Document changed since backup: ${document.name}`)
    }
    if (collection === 'siteSections' &&
      currentFields.sectionId?.stringValue !== (fields.sectionId?.stringValue ?? fields.slug?.stringValue)) {
      fail(`Section changed since backup: ${document.name}`)
    }
    const updateFields = {
      ...(fields.slug ? { slug: fields.slug } : {}),
      ...(fields.sectionId ? { sectionId: fields.sectionId } : {}),
    }
    return [{
      update: { name: document.name, fields: updateFields },
      updateMask: { fieldPaths: collection === 'siteSections' ? ['slug', 'sectionId'] : ['slug'] },
      currentDocument: { updateTime: row.updateTime },
    }]
  })
  await commit(token, writes)
  console.log(`Restored ${writes.length} documents from ${file}`)
}

async function main() {
  const [mode, file] = process.argv.slice(2)
  if (!['--dry-run', '--apply', '--verify', '--rollback'].includes(mode) ||
    (mode === '--rollback' && !file) || (mode !== '--rollback' && file)) {
    fail('Usage: --dry-run | --apply | --verify | --rollback <backup-file>')
  }
  const token = await accessToken()
  if (mode === '--rollback') return rollback(token, file)
  const snapshot = await readAll(token)
  const changes = planChanges(snapshot)
  console.log(JSON.stringify({
    projectId,
    mode,
    changes: Object.fromEntries(collections.map((name) => [
      name, changes.filter((item) => item.collection === name).length,
    ])),
  }, null, 2))
  if (mode === '--verify') {
    if (changes.length) fail(`Verification failed: ${changes.length} documents still need migration.`)
    return
  }
  if (mode === '--apply' && changes.length) {
    const file = await backup(snapshot)
    console.log(`Backup saved to ${file}`)
    await commit(token, changes.map(writeFor))
    const remaining = planChanges(await readAll(token))
    if (remaining.length) fail(`Verification failed: ${remaining.length} documents remain unmigrated.`)
    console.log(`Migrated and verified ${changes.length} documents.`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error instanceof Error ? error.message : String(error))
    process.exitCode = 1
  })
}
