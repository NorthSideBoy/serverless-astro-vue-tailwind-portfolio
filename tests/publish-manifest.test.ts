import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { writePublishManifest } from '../src/lib/server/publishManifest'

const directories: string[] = []

function tempManifest(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'portfolio-publish-manifest-'))
  directories.push(dir)
  return path.join(dir, 'publish-manifest.json')
}

afterEach(() => {
  for (const dir of directories.splice(0)) rmSync(dir, { recursive: true, force: true })
  vi.restoreAllMocks()
})

describe('publish manifest writer', () => {
  const env = {
    FIREBASE_PROJECT_ID: 'portfolio-fixture',
    FIREBASE_CLIENT_EMAIL: 'reader@example.test',
    FIREBASE_PRIVATE_KEY: 'unused',
  }

  it('writes the fingerprint of the deployed content', async () => {
    const output = tempManifest()
    const fingerprint = 'a'.repeat(64)
    const manifest = await writePublishManifest(output, {
      env,
      readFingerprint: vi.fn(async () => ({ fingerprint, checkedAt: '2026-12-15T10:00:00.000Z' })),
      now: new Date('2026-12-15T10:00:05.000Z'),
    })

    expect(manifest).toEqual({ fingerprint, generatedAt: '2026-12-15T10:00:05.000Z' })
    expect(JSON.parse(readFileSync(output, 'utf8'))).toEqual(manifest)
  })

  it('removes a stale manifest when credentials are missing', async () => {
    const output = tempManifest()
    writeFileSync(output, '{"fingerprint":"stale"}')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await expect(writePublishManifest(output, { env: null })).resolves.toBeNull()
    expect(existsSync(output)).toBe(false)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('Publish manifest skipped'))
  })

  it('does not block the build when the fingerprint read fails', async () => {
    const output = tempManifest()
    writeFileSync(output, '{"fingerprint":"stale"}')
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await expect(writePublishManifest(output, {
      env,
      readFingerprint: vi.fn(async () => { throw new Error('FIRESTORE_DOWN') }),
    })).resolves.toBeNull()
    expect(existsSync(output)).toBe(false)
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('FIRESTORE_DOWN'))
  })
})
