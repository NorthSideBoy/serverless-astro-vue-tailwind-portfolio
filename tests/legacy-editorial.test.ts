import { describe, expect, it } from 'vitest'
import { normalizeLegacyEditorialDocument } from '../src/data/schemas/legacy'
import { collectionSchemas, type CollectionName } from '../src/data/schemas/registry'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { normalizeDraft } from '../src/components/admin/lib/factories'
import { issuesFor } from '../src/components/admin/lib/validation'
import { validateEditorialChange, validateRecord } from '../src/lib/admin/validation'

const obsolete = [
  'siteSettings', 'siteSections', 'stackGroups', 'technologies',
  'experience', 'projects', 'education', 'certifications',
] as const

describe('editing Firestore records from before the slug migration', () => {
  it('strips obsolete slugs and restores the semantic section identifier on read', () => {
    const timestamp = { type: 'firestore/timestamp/1.0', seconds: 1704067200, nanoseconds: 123000000 }
    for (const collection of obsolete) {
      const source = fixtureDocuments[collection][0]!
      const old = {
        ...source, slug: collection === 'siteSections' ? 'hero' : 'previous-key',
        createdAt: timestamp, updatedAt: timestamp,
      }
      if (collection === 'siteSections') delete (old as Record<string, unknown>).sectionId
      expect(collectionSchemas[collection].element.safeParse(old).success).toBe(false)
      const normalized = normalizeLegacyEditorialDocument(collection, old)
      expect(normalized).not.toHaveProperty('slug')
      const draft = normalizeDraft(collection, old)
      expect(issuesFor(collection, draft)).toEqual([])
      expect(validateRecord(collection, source.id, draft).error).toBeUndefined()
      if (collection === 'siteSections') expect(normalized.sectionId).toBe('hero')
    }
    const article = fixtureDocuments.articles[0]!
    expect(normalizeLegacyEditorialDocument('articles', article)).toBe(article)
    expect(() => normalizeLegacyEditorialDocument('siteSections', {
      ...fixtureDocuments.siteSections[0],
      slug: 'about',
    })).toThrow('conflicting sectionId')
  })

  it('turns Firestore Lite timestamps into editable ISO dates, including older local drafts', () => {
    const project = fixtureDocuments.projects[0]!
    const timestamp = { type: 'firestore/timestamp/1.0', seconds: 1704067200, nanoseconds: 123000000 }
    const draft = normalizeDraft('projects', { ...project, slug: 'legacy-project', createdAt: timestamp, updatedAt: timestamp })
    expect(draft.createdAt).toBe('2024-01-01T00:00:00.123Z')
    expect(draft.updatedAt).toBe('2024-01-01T00:00:00.123Z')
    expect(draft).not.toHaveProperty('slug')
    expect(validateRecord('projects', project.id, draft).error).toBeUndefined()
    const section = normalizeDraft('siteSections', { ...fixtureDocuments.siteSections[0], slug: 'hero', sectionId: undefined, createdAt: timestamp, updatedAt: timestamp })
    expect(section.sectionId).toBe('hero')
    expect(validateRecord('siteSections', fixtureDocuments.siteSections[0]!.id, section).error).toBeUndefined()
  })

  it('validates the full editorial graph while other stored documents still have old slugs', async () => {
    const records = Object.fromEntries(
      [...obsolete, 'articles', 'reviews'].map((collection) => [
        collection,
        fixtureDocuments[collection as CollectionName].map((source) => {
          const data: Record<string, unknown> = { ...source }
          if (collection !== 'articles' && collection !== 'reviews') {
            data.slug = collection === 'siteSections' ? data.sectionId : 'legacy-key'
            if (collection === 'siteSections') delete data.sectionId
          }
          return { id: source.id, data }
        }),
      ]),
    ) as Record<CollectionName, { id: string; data: Record<string, unknown> }[]>
    const project = fixtureDocuments.projects[0]!
    expect(await validateEditorialChange(
      async (collection) => records[collection],
      'projects',
      project.id,
      project,
    )).toEqual([])
  })
})
