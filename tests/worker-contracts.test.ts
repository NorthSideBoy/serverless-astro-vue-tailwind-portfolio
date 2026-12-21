import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { collectionSchemas } from '../src/data/schemas/registry'
import { PUBLIC_COLLECTIONS } from '../workers/publisher/firestore'
import { COLLECTIONS as MEDIA_COLLECTIONS } from '../workers/media/references'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

describe('worker shared contracts', () => {
  it('keeps both Firebase administrator token verifiers byte-identical', () => {
    const media = readFileSync(path.join(root, 'workers/media/auth.ts'), 'utf8')
    const publisher = readFileSync(path.join(root, 'workers/publisher/auth.ts'), 'utf8')
    expect(media).toBe(publisher)
  })

  it('covers every editorial collection in media references and publisher fingerprints', () => {
    const registry = Object.keys(collectionSchemas).sort()
    expect([...MEDIA_COLLECTIONS].sort()).toEqual(registry)
    expect([...PUBLIC_COLLECTIONS, 'reviews'].sort()).toEqual(registry)
  })

  it('disables workers.dev and preview URLs on both Workers', () => {
    for (const worker of ['media', 'publisher']) {
      const config = readFileSync(path.join(root, `workers/${worker}/cloudflare.config.ts`), 'utf8')
      expect(config).toContain('workersDev: false')
      expect(config).toContain('previewUrls: false')
    }
  })
})
