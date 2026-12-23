import { describe, expect, it } from 'vitest'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { articlePublicPaths, computeArticleStats, isFutureSchedule, primaryArticlePath } from '../src/components/admin/lib/articles'
import { blankRecord, normalizeDraft } from '../src/components/admin/lib/factories'
import { fieldErrors, issueSummary, issuesFor } from '../src/components/admin/lib/validation'
import { isRecordPendingPublish } from '../src/components/admin/lib/publish'
import { articleSchema } from '../src/data/schemas/article/document'
import type { AdminRecord } from '../src/lib/admin/validation'

function articleWith(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return { ...structuredClone(fixtureDocuments.articles[0]!), ...overrides }
}

describe('editor article helpers', () => {
  it('computes live word count, reading time and heading outline', () => {
    const stats = computeArticleStats([
      { type: 'heading', level: 2, id: 'intro', segments: [{ type: 'text', text: 'Introducción' }] },
      { type: 'paragraph', segments: [{ type: 'text', text: 'Uno dos tres cuatro cinco seis siete ocho nueve diez.' }] },
      { type: 'heading', level: 3, segments: [{ type: 'text', text: 'Detalle' }] },
    ])
    expect(stats.blocks).toBe(3)
    expect(stats.words).toBe(12)
    expect(stats.minutes).toBe(1)
    expect(stats.headings).toEqual([
      { id: 'intro', text: 'Introducción', level: 2, blockIndex: 0 },
      { id: 'sec-2', text: 'Detalle', level: 3, blockIndex: 2 },
    ])
  })

  it('derives public URLs from the available translations', () => {
    expect(articlePublicPaths({ slug: 'solo-en', translations: { en: {} } }))
      .toEqual([{ locale: 'en', path: '/en/blog/solo-en/' }])
    expect(articlePublicPaths({ slug: 'both', translations: { es: {}, en: {} } }))
      .toEqual([
        { locale: 'es', path: '/blog/both/' },
        { locale: 'en', path: '/en/blog/both/' },
      ])
    expect(primaryArticlePath({ slug: 'solo-en', translations: { en: {} } })).toBe('/en/blog/solo-en/')
  })

  it('detects future schedules and accepts optional SEO fields', () => {
    const future = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10)
    const past = '2020-01-01'
    expect(isFutureSchedule(future)).toBe(true)
    expect(isFutureSchedule(past)).toBe(false)
    const article = articleWith({
      scheduledFor: future,
      seo: { title: { es: 'Título SEO', en: 'SEO title' }, description: { es: 'Descripción SEO' } },
    })
    expect(articleSchema.safeParse(article).success).toBe(true)
  })

  it('maps empty media paths and blank cover alt to friendly, non-duplicated errors', () => {
    const blank = blankRecord('articles') as Record<string, unknown>
    const errors = fieldErrors(issuesFor('articles', blank))
    expect(errors['cover.src']?.join(' ')).toContain('Añade una imagen de portada.')
    expect(errors['cover.alt']?.join(' ')).toContain('al menos un idioma')
    expect(errors['cover.alt.es']).toBeUndefined()
    expect(errors['cover.alt.en']).toBeUndefined()

    const article = normalizeDraft('articles', articleWith({ cover: { src: '/images/a.png', alt: { es: '   ', en: '' } } })) as Record<string, any>
    const normalizedErrors = fieldErrors(issuesFor('articles', article))
    expect(normalizedErrors['cover.alt']).toBeDefined()
    expect(normalizedErrors['cover.alt.es']).toBeUndefined()
  })

  it('adds the remaining count to the validation summary', () => {
    const issues = issuesFor('articles', blankRecord('articles') as Record<string, unknown>)
    const summary = issueSummary(issues)
    expect(summary).toMatch(/y \d+ problemas? más/)
  })

  it('never marks draft rows as pending publication', () => {
    const status = {
      configured: true,
      pendingChanges: true,
      deployed: { status: 'unknown' as const, fingerprint: null },
      manualRetryAfterSeconds: 0,
      state: {
        fingerprint: 'abc',
        checkedAt: null,
        lastBuildAt: '2026-12-15T10:00:00.000Z',
        lastBuildId: 'build-1',
        lastReason: 'manual',
      },
    }
    const draft: AdminRecord = {
      id: 'draft',
      data: { status: 'draft', updatedAt: '2026-12-15T11:00:00.000Z' },
    }
    const published: AdminRecord = {
      id: 'published',
      data: { status: 'published', updatedAt: '2026-12-15T11:00:00.000Z' },
    }
    expect(isRecordPendingPublish(draft, status)).toBe(false)
    expect(isRecordPendingPublish(published, status)).toBe(true)
  })
})
