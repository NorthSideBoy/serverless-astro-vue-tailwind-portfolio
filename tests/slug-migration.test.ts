import { describe, expect, it } from 'vitest'
import { collections, planChanges } from '../scripts/remove-redundant-slugs.mjs'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { sectionIds } from '../src/data/schemas/siteSection'
import { validateContentGraph } from '../src/data/schemas/graph'
import { parseCollection } from '../src/data/schemas/registry'

const record = (collection: string, id: string, fields: Record<string, any>) => ({
  name: `projects/fixture/databases/(default)/documents/${collection}/${id}`,
  updateTime: '2024-01-01T00:00:00Z',
  fields: Object.fromEntries(Object.entries(fields).map(([key, value]) => [
    key, { stringValue: String(value) },
  ])),
})

function snapshot() {
  const sections = sectionIds.map((sectionId, index) =>
    record('siteSections', `section-${index}`, { id: `section-${index}`, slug: sectionId }))
  return {
    ...Object.fromEntries(collections.map((name) => [name, []])),
    siteSettings: [record('siteSettings', 'settings', { id: 'settings', slug: 'main' })],
    siteSections: sections,
    projects: [record('projects', 'project', { id: 'project', slug: 'legacy-project' })],
  }
}

describe('redundant Firestore slug removal', () => {
  it('plans only obsolete slugs and maps the fixed section key', () => {
    const changes = planChanges(snapshot())
    expect(changes).toHaveLength(sectionIds.length + 2)
    expect(changes.find((change) => change.collection === 'siteSections')?.sectionId).toBe('hero')
    const migrated = snapshot()
    for (const documents of Object.values(migrated)) {
      for (const document of documents) {
        if (document.fields.slug) {
          if (document.name.includes('/siteSections/')) document.fields.sectionId = document.fields.slug
          delete document.fields.slug
        }
      }
    }
    expect(planChanges(migrated)).toEqual([])
  })

  it('rejects missing or conflicting section keys', () => {
    const invalid = snapshot()
    invalid.siteSections[0]!.fields.sectionId = { stringValue: 'about' }
    expect(() => planChanges(invalid)).toThrow('Conflicting section keys')
  })

  it('accepts only the article URL slug in persisted editorial fixtures', () => {
    for (const collection of collections as (keyof typeof fixtureDocuments)[]) {
      const docs = fixtureDocuments[collection]
      expect(parseCollection(collection, docs).length).toBe(docs.length)
      for (const doc of docs) expect('slug' in doc).toBe(false)
    }
    expect(fixtureDocuments.articles.every((article) => Boolean(article.slug))).toBe(true)
    expect(validateContentGraph({
      ...fixtureDocuments,
      articles: [fixtureDocuments.articles[0]!, {
        ...fixtureDocuments.articles[1]!,
        slug: fixtureDocuments.articles[0]!.slug,
      }],
    } as any)).toContain('articles: duplicate public slugs')
  })
})
