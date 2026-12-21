import { describe, expect, it } from 'vitest'
import {
  COLLECTIONS,
  buildPlan,
  reviveTimestamps,
  verifyPlan,
} from '../scripts/migrate-uuid-schema.mjs'
import { fieldsOf, fromValue, toValue } from '../scripts/firestore-rest.mjs'

type RawDocument = {
  id: string
  data: Record<string, unknown>
  createTime: Date
  updateTime: Date
}

function rawDocument(id: string, data: Record<string, unknown> = {}): RawDocument {
  return {
    id,
    data,
    createTime: new Date('2024-01-01T00:00:00.000Z'),
    updateTime: new Date('2024-01-02T00:00:00.000Z'),
  }
}

function rawSnapshot(overrides: Record<string, RawDocument[]> = {}): Record<string, RawDocument[]> {
  return Object.fromEntries(
    COLLECTIONS.map((collection) => [collection, overrides[collection] ?? []]),
  )
}

describe('schema v2 migration plan', () => {
  it('remaps references and builds a verifiable UUID plan', () => {
    const raw = rawSnapshot({
      siteSettings: [rawDocument('main', { seo: {} })],
      stackGroups: [rawDocument('backend', { name: { es: 'Backend', en: 'Backend' }, order: 0 })],
      technologies: [rawDocument('ts', {
        name: 'TypeScript', type: 'technology', stackGroupId: 'backend', order: 0,
      })],
      experience: [rawDocument('acme', {
        org: 'Acme', tech: [{ id: 'ts', label: 'TypeScript' }], order: 0,
      })],
      projects: [rawDocument('mvc', {
        title: { es: 'MVC', en: 'MVC' }, experienceIds: ['acme'], tech: [{ id: 'ts' }], order: 0,
      })],
      articles: [rawDocument('hello', {
        slug: 'hello', title: 'Hello', status: 'draft',
        updatedAt: new Date('2024-02-01T00:00:00.000Z'),
      })],
      reviews: [rawDocument('rv', {
        quote: 'Bien', projectSlugs: ['mvc'], experienceIds: ['acme'], approved: false,
      })],
      adminAudit: [rawDocument('audit', {
        collection: 'projects', recordId: 'mvc', action: 'delete',
        at: new Date('2024-03-01T00:00:00.000Z'),
      })],
    })

    const { plan, mapping } = buildPlan(raw)
    expect(() => verifyPlan(plan)).not.toThrow()

    const byOld = new Map(plan.map((item) => [`${item.collection}/${item.oldId}`, item]))
    const project = byOld.get('projects/mvc')!
    const technology = byOld.get('technologies/ts')!
    const experience = byOld.get('experience/acme')!
    const review = byOld.get('reviews/rv')!
    const article = byOld.get('articles/hello')!
    const audit = byOld.get('adminAudit/audit')!

    expect(project.data.id).toBe(mapping.get('projects/mvc'))
    expect(project.data.tech).toEqual([{ id: technology.data.id }])
    expect(project.data.experienceIds).toEqual([experience.data.id])
    expect(technology.data.stackGroupId).toBe(mapping.get('stackGroups/backend'))
    expect(review.data.projectIds).toEqual([project.data.id])
    expect(review.data.projectSlugs).toBeUndefined()
    expect(article.data.contentUpdatedAt).toEqual(new Date('2024-02-01T00:00:00.000Z'))
    expect(audit.data.recordId).toBe(project.data.id)
    expect(audit.data.recordIdLegacy).toBe('mvc')

    const duplicated = plan.map((item) => ({ ...item }))
    duplicated.push({ ...duplicated[0]! })
    expect(() => verifyPlan(duplicated)).toThrow('Duplicate slug')
  })

  it('round-trips Firestore REST values and revives audit timestamps', () => {
    const data = {
      title: 'Portada',
      order: 2,
      ratio: 1.5,
      active: true,
      empty: null,
      tags: ['a', 'b'],
      meta: { label: 'ES' },
    }
    expect(fromValue({ mapValue: { fields: fieldsOf(data) } })).toEqual(data)
    expect(toValue('hola')).toEqual({ stringValue: 'hola' })
    expect(toValue(3)).toEqual({ integerValue: '3' })
    expect(toValue(1.5)).toEqual({ doubleValue: 1.5 })
    expect(toValue([1, 2])).toEqual({ arrayValue: { values: [{ integerValue: '1' }, { integerValue: '2' }] } })
    expect(toValue([])).toEqual({ arrayValue: {} })

    const revived = reviveTimestamps({
      createdAt: '2024-01-01T00:00:00.000Z',
      updatedAt: '2024-01-02T00:00:00.000Z',
      at: '2024-01-03T00:00:00.000Z',
      publishedAt: '2024-01-01',
    })
    expect(revived.createdAt).toBeInstanceOf(Date)
    expect(revived.updatedAt).toBeInstanceOf(Date)
    expect(revived.at).toBeInstanceOf(Date)
    expect(revived.publishedAt).toBe('2024-01-01')
  })
})
