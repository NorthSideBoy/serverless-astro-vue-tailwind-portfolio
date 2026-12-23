import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'
import { collectionSchemas } from '../src/data/schemas/registry'
import { PUBLIC_COLLECTIONS } from '../workers/publisher/firestore'
import { COLLECTIONS as MEDIA_COLLECTIONS } from '../workers/media/references'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

describe('worker shared contracts', () => {
  it('keeps every Firebase administrator token verifier byte-identical', () => {
    const media = readFileSync(path.join(root, 'workers/media/auth.ts'), 'utf8')
    const publisher = readFileSync(path.join(root, 'workers/publisher/auth.ts'), 'utf8')
    const analytics = readFileSync(path.join(root, 'workers/analytics/auth.ts'), 'utf8')
    expect(media).toBe(publisher)
    expect(analytics).toBe(publisher)
  })

  it('covers every editorial collection in media references and publisher fingerprints', () => {
    const registry = Object.keys(collectionSchemas).sort()
    expect([...MEDIA_COLLECTIONS].sort()).toEqual(registry)
    expect([...PUBLIC_COLLECTIONS, 'reviews'].sort()).toEqual(registry)
  })

  it('excludes every independent Worker package from the site type-check', () => {
    const tsconfig = JSON.parse(readFileSync(path.join(root, 'tsconfig.json'), 'utf8')) as { exclude?: string[] }
    const workers = readdirSync(path.join(root, 'workers'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory() && existsSync(path.join(root, 'workers', entry.name, 'package.json')))
      .map((entry) => `workers/${entry.name}`)
      .sort()
    expect(workers).toEqual(['workers/analytics', 'workers/media', 'workers/publisher'])
    for (const worker of workers) expect(tsconfig.exclude).toContain(worker)
  })

  it('disables workers.dev and preview URLs on all Workers', () => {
    for (const worker of ['media', 'publisher', 'analytics']) {
      const config = readFileSync(path.join(root, `workers/${worker}/cloudflare.config.ts`), 'utf8')
      expect(config).toContain('workersDev: false')
      expect(config).toContain('previewUrls: false')
    }
  })

  it('publishes the analytics Worker on its dedicated custom domain with a secret token', () => {
    const config = readFileSync(path.join(root, 'workers/analytics/cloudflare.config.ts'), 'utf8')
    expect(config).toContain("'analytics.northsideboy.dev'")
    expect(config).toContain('CF_ANALYTICS_API_TOKEN: bindings.secret()')
    expect(config).toContain('domains: [hostname]')
  })

  it('gates localhost origins behind explicit flags on the administrative Workers', () => {
    const publisher = readFileSync(path.join(root, 'workers/publisher/cloudflare.config.ts'), 'utf8')
    const analytics = readFileSync(path.join(root, 'workers/analytics/cloudflare.config.ts'), 'utf8')
    expect(publisher).toContain("process.env.PUBLISH_ALLOW_LOCALHOST === 'true'")
    expect(analytics).toContain("process.env.ANALYTICS_ALLOW_LOCALHOST === 'true'")
    expect(publisher).toContain('allowLocalhost && local')
    expect(analytics).toContain('allowLocalhost && local')
  })
})
