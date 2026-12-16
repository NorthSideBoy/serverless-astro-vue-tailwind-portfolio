import { describe, expect, it } from 'vitest'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { articleSchema } from '../src/data/schemas/article/document'
import { prepareArticleForSave, restoreArticleSavedDates } from '../src/lib/admin/articleDates'

const firstSave = '2026-12-11T23:59:59.000Z'
const laterSave = '2026-12-12T00:00:01.000Z'

function article(): Record<string, unknown> {
  return structuredClone(fixtureDocuments.articles[0]!) as Record<string, unknown>
}

describe('article publication dates in the CMS', () => {
  it('leaves a new draft unpublished and dates its first published save', () => {
    const draft = article()
    draft.status = 'draft'
    delete draft.publishedAt
    delete draft.contentUpdatedAt

    const savedDraft = prepareArticleForSave({ ...draft, publishedAt: '2000-01-01' }, null, firstSave)
    expect(savedDraft.publishedAt).toBeUndefined()
    expect(savedDraft.contentUpdatedAt).toBe('2026-12-11')
    expect(articleSchema.safeParse(savedDraft).success).toBe(true)

    const published = prepareArticleForSave({ ...savedDraft, status: 'published' }, savedDraft, laterSave)
    expect(published.publishedAt).toBe('2026-12-12')
    expect(published.contentUpdatedAt).toBe('2026-12-12')
    expect(articleSchema.safeParse(published).success).toBe(true)
  })

  it('ignores an injected publication date on a new published article', () => {
    const published = prepareArticleForSave({ ...article(), publishedAt: '1999-01-01' }, null, firstSave)
    expect(published.publishedAt).toBe('2026-12-11')
    expect(published.contentUpdatedAt).toBe('2026-12-11')
  })

  it('preserves the first date across edits, withdrawal and republication', () => {
    const saved = { ...article(), publishedAt: '2024-05-03' }
    const changed = { ...saved, publishedAt: '2030-01-01', contentUpdatedAt: '1999-01-01' }
    const edited = prepareArticleForSave(changed, saved, laterSave)
    expect(edited.publishedAt).toBe('2024-05-03')
    expect(edited.contentUpdatedAt).toBe('2026-12-12')

    const withdrawn = prepareArticleForSave({ ...changed, status: 'draft' }, saved, laterSave)
    expect(withdrawn.publishedAt).toBe('2024-05-03')
    expect(articleSchema.safeParse(withdrawn).success).toBe(true)
    expect(prepareArticleForSave({ ...withdrawn, status: 'published' }, withdrawn, laterSave).publishedAt)
      .toBe('2024-05-03')
  })

  it('keeps historical future dates valid without rewriting their publication date', () => {
    const saved = { ...article(), publishedAt: '2030-01-01' }
    const changed = prepareArticleForSave(saved, saved, laterSave)
    expect(changed.publishedAt).toBe('2030-01-01')
    expect(changed.contentUpdatedAt).toBe('2030-01-01')
    expect(articleSchema.safeParse(changed).success).toBe(true)
  })

  it('uses the requested schedule date as the first publication date', () => {
    const draft = article()
    draft.status = 'draft'
    delete draft.publishedAt
    delete draft.contentUpdatedAt
    draft.scheduledFor = '2030-05-01'
    draft.status = 'published'

    const scheduled = prepareArticleForSave(draft, null, firstSave)
    expect(scheduled.scheduledFor).toBe('2030-05-01')
    expect(scheduled.publishedAt).toBe('2030-05-01')
    expect(scheduled.contentUpdatedAt).toBe('2030-05-01')
    expect(articleSchema.safeParse(scheduled).success).toBe(true)

    const cleared = prepareArticleForSave({ ...draft, scheduledFor: '' }, null, firstSave)
    expect(cleared.scheduledFor).toBeUndefined()
    expect(cleared.publishedAt).toBe('2026-12-11')
    expect(articleSchema.safeParse(cleared).success).toBe(true)
  })

  it('discards JSON and local-recovery changes to publication dates', () => {
    const saved = { ...article(), publishedAt: '2024-05-03', contentUpdatedAt: '2024-08-01' }
    const changed = { ...saved, publishedAt: '2030-01-01', contentUpdatedAt: '2030-01-01' }
    expect(restoreArticleSavedDates(changed, saved)).toMatchObject({
      publishedAt: '2024-05-03',
      contentUpdatedAt: '2024-08-01',
    })
    const unsaved = restoreArticleSavedDates(changed, null)
    expect(unsaved.publishedAt).toBeUndefined()
    expect(unsaved.contentUpdatedAt).toBeUndefined()
  })
})
