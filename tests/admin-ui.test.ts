import { describe, expect, it } from 'vitest'
import { FIXTURE_IDS, fixtureDocuments } from '../src/lib/server/fixtures'
import type { AdminCollection, AdminRecord } from '../src/lib/admin/validation'
import { blankRecord, nextOrder, normalizeDraft, recordHeading, slugify } from '../src/components/admin/lib/factories'
import { computeHealth } from '../src/components/admin/lib/health'
import { usesOf } from '../src/components/admin/lib/storeUsage'
import { aiConcepts } from '../src/data/aiConcepts'
import { adminModuleHref, adminRecordHref } from '../src/components/admin/lib/collections'
import { countLocaleIssues, firstLocaleWithIssues, languageLabel, localeFromPath } from '../src/components/admin/lib/locale'
import { fieldErrors, humanizeIssueMessage, issuesFor, pathLabel } from '../src/components/admin/lib/validation'
import { buildPreviewModel, normalizePreviewRecords } from '../src/components/admin/vue/preview/previewModel'
import { blockGroups, blockTypes, defaultBlock } from '../src/components/admin/lib/blocks'
import { collectionUsesBilingualFields, currentPublicPath, isCollectionModule, moduleLabels, navGroups, navPrimary, navPrimaryEntries, recordSummary, sectionLabel } from '../src/components/admin/lib/collections'
import { buildSiteMap } from '../src/components/admin/lib/siteMap'
import { isRecordPendingPublish } from '../src/components/admin/lib/publish'
import { buildMediaUsage } from '../src/components/admin/lib/mediaUsage'
import { moveItem } from '../src/components/admin/lib/reorder'
import {
  articleOrderGroup,
  collectionHasOrder,
  orderGroupRange,
  orderPositionOf,
  parseOrderPosition,
  sortRowsForOrder,
} from '../src/components/admin/lib/order'
import { expectedOrderMap, verifyOrderSnapshot } from '../src/lib/admin/order'
import { nextReviewOrder, sortReviewsForPublication } from '../src/components/admin/lib/reviews'

function recordsForTests(): Record<AdminCollection, AdminRecord[]> {
  const names = ['siteSettings', 'siteSections', 'stackGroups', 'technologies', 'experience', 'projects', 'education', 'certifications', 'articles', 'reviews'] as const
  const records = Object.fromEntries(names.map((name) => [
    name,
    fixtureDocuments[name].map((data) => ({ id: String((data as { id: string }).id), data: data as Record<string, unknown> })),
  ])) as Record<Exclude<AdminCollection, 'forms'>, AdminRecord[]>
  return { ...records, forms: [] }
}

describe('admin factories', () => {
  it('normalizes titles into kebab-case slugs without accents', () => {
    expect(slugify('Diseño de sistemas: API + Datos')).toBe('diseno-de-sistemas-api-datos')
    expect(slugify('  Hola   Mundo  ')).toBe('hola-mundo')
  })

  it('creates a blank draft for every creatable collection', () => {
    for (const collection of ['articles', 'projects', 'experience', 'education', 'certifications', 'technologies', 'stackGroups'] as const) {
      const blank = blankRecord(collection)
      expect(blank.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
      expect(typeof blank.order).toBe('number')
    }
    expect(blankRecord('articles').status).toBe('draft')
    expect(blankRecord('projects').visibility).toBe('public')
    expect(blankRecord('experience').endMonth).toBeNull()
    expect(blankRecord('education').endYear).toBeNull()
  })

  it('computes the next order from existing records', () => {
    const records = recordsForTests().projects
    expect(nextOrder(records)).toBe(2)
  })

  it('fills required UI defaults without inventing content', () => {
    const project = normalizeDraft('projects', { id: 'draft' })
    expect(project.collaboration).toBe(false)
    expect(project.featured).toBe(false)
    expect(project.visibility).toBe('public')
    expect((project.media as Record<string, unknown>).type).toBe('monogram')

    expect(normalizeDraft('experience', { id: 'draft' }).endMonth).toBeNull()
    expect(normalizeDraft('education', { id: 'draft' }).endYear).toBeNull()
    expect(normalizeDraft('projects', { id: 'draft', startMonth: '2025-02' }).endMonth).toBeNull()
    expect(normalizeDraft('projects', { id: 'draft' }).startMonth).toBeUndefined()
    expect(normalizeDraft('technologies', { id: 'draft' }).stackGroupId).toBeUndefined()
    expect(normalizeDraft('articles', { id: 'draft' }).status).toBe('draft')

    const section = normalizeDraft('siteSections', { sectionId: 'projects', copy: { es: {}, en: {} } }) as Record<string, any>
    expect(section.copy.es.more).toBeDefined()
    expect(section.copy.es.index.meta).toBeDefined()
    expect(section.copy.es.moreEyebrow).toBeUndefined()

    const about = normalizeDraft('siteSections', { sectionId: 'about', copy: { es: {}, en: {} } }) as Record<string, any>
    expect(about.copy.es.body).toHaveLength(1)
    expect(about.copy.es.body[0].type).toBe('paragraph')
    expect(about.copy.es.facts).toEqual([])
    expect(about.copy.es.roles).toEqual([])
    expect(about.copy.es.recordLabel).toBeUndefined()
    expect(about.copy.es.rolesLabel).toBeUndefined()

    const skills = normalizeDraft('siteSections', { sectionId: 'skills', copy: { es: {}, en: {} } }) as Record<string, any>
    expect(skills.copy.es.areas).toHaveLength(5)
    expect(skills.copy.es.practices).toEqual([])
    expect(skills.copy.es.areasLabel).toBeUndefined()
    expect(skills.copy.es.areasAction).toBeUndefined()

    const hero = normalizeDraft('siteSections', { sectionId: 'hero', copy: { es: {}, en: {} } }) as Record<string, any>
    expect(hero.copy.es.stats).toEqual([])
    expect(hero.copy.es.primary).toBeUndefined()
    expect(hero.copy.es.secondary).toBeUndefined()

    const ai = normalizeDraft('siteSections', { sectionId: 'ai', copy: { es: {}, en: {} } }) as Record<string, any>
    expect(ai.copy.es.method).toEqual([])
    expect(ai.copy.es.integrations).toEqual([])
    expect(ai.copy.es.integrationsLead).toEqual([])
    expect(ai.copy.es.methodTitle).toBe('')

    const stack = normalizeDraft('siteSections', { sectionId: 'stack', copy: { es: {}, en: {} } }) as Record<string, any>
    expect(stack.copy.es.technologiesLabel).toBeUndefined()
    const experience = normalizeDraft('siteSections', { sectionId: 'experience', copy: { es: {}, en: {} } }) as Record<string, any>
    expect(experience.copy.es.cv).toBeUndefined()

    const settings = normalizeDraft('siteSettings', {}) as Record<string, any>
    expect(settings.identity).toBeDefined()
    expect(settings.contact.socials).toEqual([])
    expect(settings.seo.title).toEqual({ es: '', en: '' })
  })

  it('keeps fixed sections out of the creatable collection router', () => {
    expect(isCollectionModule('articles')).toBe(true)
    expect(isCollectionModule('reviews')).toBe(false)
    expect(isCollectionModule('siteSections')).toBe(true)
    expect(isCollectionModule('inicio')).toBe(false)
    expect(isCollectionModule('almacenamiento')).toBe(false)
    expect(isCollectionModule('metricas')).toBe(false)
  })

  it('places metrics beside the dashboard and keeps storage in the system group', () => {
    expect(moduleLabels.almacenamiento).toBe('Almacenamiento')
    expect(moduleLabels.metricas).toBe('Métricas')
    expect(navPrimaryEntries).toEqual([
      { key: 'inicio', label: 'Tablero', icon: 'layout-dashboard' },
      { key: 'metricas', label: 'Métricas', icon: 'chart-column' },
    ])
    expect(navGroups.find((group) => group.title === 'Sistema')?.entries).toEqual([
      { key: 'almacenamiento', label: 'Almacenamiento', icon: 'hard-drive' },
    ])
  })

  it('groups the navigation by editorial intent and names the home module Inicio', () => {
    expect(navPrimary).toEqual({ key: 'inicio', label: 'Tablero', icon: 'layout-dashboard' })
    expect(navGroups.map((group) => group.title)).toEqual(['Bandeja', 'Contenido', 'Stack', 'Página', 'Sistema'])
    expect(navGroups.find((group) => group.title === 'Bandeja')?.entries.map((entry) => entry.label))
      .toEqual(['Reseñas', 'Mensajes'])
    expect(navGroups.find((group) => group.title === 'Página')?.entries).toEqual([
      { key: 'siteSections', label: 'Inicio', icon: 'layout-dashboard' },
      { key: 'siteSettings', label: 'Ajustes', icon: 'user' },
    ])
    expect(moduleLabels.siteSections).toBe('Inicio')
    expect(moduleLabels.inicio).toBe('Tablero')
  })

  it('maps fixed section destinations to the real public anchors', () => {
    expect(currentPublicPath('siteSections', { id: 'reviews', data: { sectionId: 'reviews' } })).toBe('/#testimonials')
    expect(currentPublicPath('siteSections', { id: 'projects', data: { sectionId: 'projects' } })).toBe('/#projects')
    expect(currentPublicPath('siteSettings', { id: 'main', data: {} })).toBeNull()
  })

  it('uses the editorial heading for each collection', () => {
    const records = recordsForTests()
    expect(recordHeading('articles', records.articles[0]!.data)).toBe('Artículo de prueba')
    expect(recordHeading('projects', records.projects[0]!.data)).toBe('Fixture Project')
    expect(recordHeading('siteSections', records.siteSections[0]!.data)).toBe('Portada')
    expect(recordHeading('siteSettings', records.siteSettings[0]!.data)).toBe('Identidad y contacto')
    expect(sectionLabel('blog')).toBe('Blog')
  })
})

describe('admin health snapshot', () => {
  it('derives pending moderation and incomplete translations from fixtures', () => {
    const health = computeHealth(recordsForTests(), 2)
    expect(health.metrics.reviewsPending).toBe(1)
    expect(health.metrics.messagesUnread).toBe(2)
    expect(health.metrics.missingTranslations).toBe(2)
    expect(health.attention.some((item) => item.id === 'pending-reviews')).toBe(true)
    expect(health.attention.some((item) => item.id === 'messages')).toBe(true)
    expect(health.attention.some((item) => item.id === 'translations')).toBe(true)
  })

  it('surfaces broken references without waiting for the build', () => {
    const records = recordsForTests()
    const project = records.projects[0]!
    project.data = structuredClone(project.data)
    project.data.tech = [{ id: 'missing-technology' }]
    const health = computeHealth(records, 0)
    const relation = health.attention.find((item) => item.id === 'relations')
    expect(relation).toBeDefined()
    expect(relation?.detail).toContain('Fixture Project')
    expect(relation?.detail).toContain('tecnología que ya no existe')
    expect(relation?.detail).not.toContain('missing-technology')
    expect(health.checks.find((check) => check.id === 'relations')?.state).toBe('warn')
  })

  it('surfaces broken AI method references and lists AI usage for technologies', () => {
    const records = recordsForTests()
    expect(usesOf(records, 'technologies', aiConcepts.sdd.id)).toEqual(expect.arrayContaining([
      expect.objectContaining({ module: 'siteSections', detail: 'Sección' }),
    ]))
    records.technologies = records.technologies.filter(row => row.id !== aiConcepts.sdd.id)
    const health = computeHealth(records, 0)
    const relation = health.attention.find(item => item.id === 'relations')
    expect(relation?.detail).toContain('Inteligencia artificial')
    expect(relation?.detail).toContain('una tecnología que ya no existe')
  })

  it('marks metrics as unavailable when a collection failed to load', () => {
    const states = {
      reviews: { status: 'error', error: 'offline', loadedAt: null },
      forms: { status: 'error', error: 'offline', loadedAt: null },
      articles: { status: 'ready', error: '', loadedAt: Date.now() },
    }
    const health = computeHealth(recordsForTests(), 0, states)
    expect(health.unavailable.reviews).toBe(true)
    expect(health.unavailable.messages).toBe(true)
    expect(health.unavailable.invalid).toBe(true)
    expect(health.checks.find((check) => check.id === 'schema')?.state).toBe('warn')
  })
})

describe('admin site map', () => {
  it('shows the About title and recognizes both translations', () => {
    const records = recordsForTests()
    const row = records.siteSections.find(row => row.data.sectionId === 'about')!
    expect(recordSummary('siteSections', row)).toMatchObject({
      secondary: 'Hola, soy Said', meta: 'ES / EN', status: { label: 'Fija' },
    })
    expect(buildSiteMap(records).chapters.find(row => row.id === 'about')?.attention).toBe(false)
  })

  it('lists the home chapters in public order with their seal numerals', () => {
    const map = buildSiteMap(recordsForTests())
    expect(map.chapters.map((row) => row.id)).toEqual([
      'hero', 'about', 'services', 'skills', 'stack', 'ai', 'experience',
      'projects', 'education', 'certifications', 'blog', 'reviews', 'contact',
    ])
    expect(map.chapters[0]).toMatchObject({ seal: '零', label: 'Portada' })
    expect(map.chapters[5]).toMatchObject({ seal: '五', label: 'Inteligencia artificial', publicPath: '/#ai' })
    expect(map.chapters[12]).toMatchObject({ seal: '十二', label: 'Contacto', publicPath: '/#contact' })
    expect(map.global.actions[0]).toMatchObject({ module: 'siteSettings' })
  })

  it('derives counts, statuses and edit destinations from the content graph', () => {
    const records = recordsForTests()
    const map = buildSiteMap(records)
    const byId = new Map(map.chapters.map((row) => [row.id, row]))

    expect(byId.get('about')?.actions).toEqual([
      { label: 'Editar textos', module: 'siteSections', id: records.siteSections[1]!.id },
    ])
    expect(byId.get('about')?.status).toEqual({ label: 'Completa', tone: 'live' })
    expect(map.global.status).toEqual({ label: 'Configurado', tone: 'live' })
    expect(byId.get('projects')).toMatchObject({
      detail: '1 público · 1 privado',
      attention: false,
    })
    expect(byId.get('projects')?.actions[0]).toEqual({ label: 'Gestionar proyectos', module: 'projects' })
    expect(byId.get('projects')?.actions[1]).toMatchObject({ label: 'Editar textos', module: 'siteSections' })
    expect(byId.get('stack')?.detail).toBe('22 tecnologías · 2 grupos')
    expect(byId.get('ai')?.detail).toBe('6 bloques de método')
    expect(byId.get('blog')).toMatchObject({ detail: '3 publicados · 2 sin traducir', attention: true })
    expect(byId.get('blog')?.status).toEqual({ label: 'Falta traducción', tone: 'pending' })
    expect(byId.get('reviews')).toMatchObject({ detail: '1 aprobada · 1 pendiente', attention: true })
    expect(byId.get('reviews')?.status).toEqual({ label: '1 pendiente', tone: 'pending' })
  })

  it('marks uninitialized sections and invalid records for review', () => {
    const records = recordsForTests()
    const projectId = records.projects[0]!.id
    const map = buildSiteMap(records, [{ collection: 'projects', id: projectId }])
    expect(map.chapters.find((row) => row.id === 'projects')?.status).toEqual({ label: 'Revisar', tone: 'danger' })
    expect(map.global.attention).toBe(false)
    const invalidSettings = buildSiteMap(records, [{ collection: 'siteSettings', id: records.siteSettings[0]!.id }])
    expect(invalidSettings.global.status).toEqual({ label: 'Revisar', tone: 'danger' })
    expect(invalidSettings.global.attention).toBe(true)

    const empty = { ...records, siteSections: [] }
    const emptyMap = buildSiteMap(empty)
    expect(emptyMap.chapters.every((row) => row.actions[0]?.module !== 'siteSections')).toBe(true)
    expect(emptyMap.chapters[0]?.status).toEqual({ label: 'Sin inicializar', tone: 'danger' })
  })
})

describe('admin publish markers and media usage', () => {
  it('marks records saved after the last build request as pending publication', () => {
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
    const later = { id: 'a', data: { updatedAt: '2026-12-15T11:00:00.000Z' } }
    const earlier = { id: 'b', data: { updatedAt: '2026-12-15T09:00:00.000Z' } }
    expect(isRecordPendingPublish(later, status)).toBe(true)
    expect(isRecordPendingPublish(earlier, status)).toBe(false)
    expect(isRecordPendingPublish(later, { ...status, pendingChanges: false })).toBe(false)
    expect(isRecordPendingPublish(later, null)).toBe(false)
  })

  it('indexes media references by editorial record for the storage detail view', () => {
    const usage = buildMediaUsage(recordsForTests())
    const cover = usage.get('/images/fixture/cover.png') ?? []
    expect(cover.length).toBe(3)
    expect(cover[0]).toMatchObject({ module: 'articles', detail: 'Artículo' })
    expect(cover.some((entry) => entry.label === 'Artículo de prueba')).toBe(true)
    expect(usage.get('/images/fixture/avatar.png')?.[0]).toMatchObject({ module: 'reviews' })
  })

  it('groups every article block type exactly once in the picker', () => {
    const grouped = blockGroups.flatMap((group) => group.types)
    expect([...grouped].sort()).toEqual([...blockTypes].sort())
    expect(new Set(grouped).size).toBe(blockTypes.length)
  })
})

describe('admin bilingual editing', () => {
  it('detects the language segment in nested error paths', () => {
    expect(localeFromPath('translations.en.title')).toBe('en')
    expect(localeFromPath('copy.es.body.0.segments')).toBe('es')
    expect(localeFromPath('links.0.label.en')).toBe('en')
    expect(localeFromPath('cover.width')).toBeNull()
    expect(firstLocaleWithIssues(['title.en', 'summary.es'])).toBe('en')
    expect(firstLocaleWithIssues(['cover.alt', 'links.0.label.en'])).toBe('en')
    expect(countLocaleIssues(['title.en', 'summary.es', 'subtitle.en', 'cover.alt'])).toEqual({ es: 1, en: 2 })
    expect(languageLabel('es')).toBe('Español')
    expect(languageLabel('en')).toBe('English')
  })

  it('only exposes the language switch for collections with localized fields', () => {
    expect(collectionUsesBilingualFields('articles')).toBe(true)
    expect(collectionUsesBilingualFields('siteSections')).toBe(true)
    expect(collectionUsesBilingualFields('siteSettings')).toBe(true)
    expect(collectionUsesBilingualFields('technologies')).toBe(true)
    expect(collectionUsesBilingualFields('certifications')).toBe(false)
    expect(collectionUsesBilingualFields('reviews')).toBe(false)
  })
})

describe('admin validation copy', () => {
  it('maps schema paths to readable labels', () => {
    expect(pathLabel('id')).toBe('Identificador')
    expect(pathLabel('cover.src')).toBe('Portada · Fuente')
    expect(pathLabel('translations.es.title')).toBe('ES · Traducciones · Título')
    expect(pathLabel('translations.es.blocks.0.segments')).toBe('ES · Traducciones · Bloques · Texto')
  })

  it('translates common Zod messages into Spanish', () => {
    expect(humanizeIssueMessage('Too small: expected string to have >=1 characters')).toBe('Este campo es obligatorio.')
    expect(humanizeIssueMessage('Expected a lowercase kebab-case slug')).toBe('Usa minúsculas, números y guiones.')
    expect(humanizeIssueMessage('Custom validation message')).toBe('Custom validation message')
  })

  it('groups issues by field with unique human messages', () => {
    const errors = fieldErrors(issuesFor('projects', { id: 'x' }))
    expect(errors.title?.length).toBeGreaterThan(0)
    expect(errors.title?.join(' ')).toContain('obligatorio')
  })
})

describe('admin list order', () => {
  it('moves an item without mutating the source list', () => {
    const source = ['a', 'b', 'c']
    expect(moveItem(source, 0, 2)).toEqual(['b', 'c', 'a'])
    expect(moveItem(source, 2, 0)).toEqual(['c', 'a', 'b'])
    expect(source).toEqual(['a', 'b', 'c'])
    expect(moveItem(source, 9, 0)).toEqual(source)
    expect(moveItem(source, 1, 1)).toEqual(source)
  })

  it('appends a new approval after explicitly ordered reviews', () => {
    const records = recordsForTests()
    expect(nextReviewOrder(records.reviews)).toBe(1)
    const approved = sortReviewsForPublication(
      records.reviews.filter((row) => row.data.approved === true),
    )
    expect(approved.map((row) => row.id)).toEqual([FIXTURE_IDS.reviewFixture])
  })

  it('keeps the public order stable when reviews share an order', () => {
    const ordered = sortReviewsForPublication([
      { id: 'older', data: { order: 0, createdAt: '2024-01-01T00:00:00.000Z' } },
      { id: 'newer', data: { order: 0, createdAt: '2024-02-01T00:00:00.000Z' } },
      { id: 'later', data: { order: 1, createdAt: '2024-03-01T00:00:00.000Z' } },
    ] as AdminRecord[])
    expect(ordered.map((row) => row.id)).toEqual(['newer', 'older', 'later'])
  })
})

describe('admin publication order', () => {
  it('knows which collections publish an explicit order', () => {
    for (const collection of ['articles', 'projects', 'experience', 'education', 'certifications', 'technologies', 'stackGroups', 'reviews'] as const) {
      expect(collectionHasOrder(collection)).toBe(true)
    }
    expect(collectionHasOrder('siteSections')).toBe(false)
  })

  it('sorts articles by date before the manual order and leaves drafts last', () => {
    const rows = [
      { id: 'older', data: { id: 'older', status: 'published', publishedAt: '2024-01-01', order: 1 } },
      { id: 'new-second', data: { id: 'new-second', status: 'published', publishedAt: '2024-03-01', order: 2 } },
      { id: 'new-first', data: { id: 'new-first', status: 'published', publishedAt: '2024-03-01', order: 1 } },
      { id: 'draft', data: { id: 'draft', status: 'draft', order: 0 } },
    ] as AdminRecord[]
    expect(sortRowsForOrder('articles', rows).map((row) => row.id))
      .toEqual(['new-first', 'new-second', 'older', 'draft'])
  })

  it('mirrors the review publication order', () => {
    const rows = [
      { id: 'older', data: { order: 1, createdAt: '2024-01-01T00:00:00.000Z' } },
      { id: 'newer', data: { order: 0, createdAt: '2024-02-01T00:00:00.000Z' } },
      { id: 'unpinned-newest', data: { createdAt: '2024-03-01T00:00:00.000Z' } },
    ] as AdminRecord[]
    expect(sortRowsForOrder('reviews', rows).map((row) => row.id))
      .toEqual(['newer', 'older', 'unpinned-newest'])
  })

  it('keeps article movements inside the same publication date', () => {
    const rows = [
      { id: 'a', data: { status: 'published', publishedAt: '2024-03-01' } },
      { id: 'b', data: { status: 'published', publishedAt: '2024-03-01' } },
      { id: 'c', data: { status: 'published', publishedAt: '2024-02-01' } },
      { id: 'd', data: { status: 'draft' } },
    ] as AdminRecord[]
    expect(orderGroupRange(rows, 0, true)).toEqual({ start: 0, end: 1 })
    expect(orderGroupRange(rows, 1, true)).toEqual({ start: 0, end: 1 })
    expect(orderGroupRange(rows, 2, true)).toEqual({ start: 2, end: 2 })
    expect(orderGroupRange(rows, 3, true)).toEqual({ start: 3, end: 3 })
    expect(orderGroupRange(rows, 0, false)).toEqual({ start: 0, end: 3 })
    expect(articleOrderGroup(rows[0]!)).toBe('2024-03-01')
    expect(articleOrderGroup(rows[1]!)).toBe('2024-03-01')
    expect(articleOrderGroup(rows[2]!)).toBe('2024-02-01')
    expect(articleOrderGroup(rows[3]!)).toBe('draft')
  })

  it('parses only whole positions inside the list', () => {
    expect(parseOrderPosition('1', 4)).toBe(0)
    expect(parseOrderPosition('4', 4)).toBe(3)
    expect(parseOrderPosition(' 2 ', 4)).toBe(1)
    for (const raw of ['', '0', '5', '-1', '1.5', '1e2', 'abc']) {
      expect(parseOrderPosition(raw, 4)).toBeNull()
    }
  })

  it('reports the 1-based position shown by the order dialog', () => {
    const rows = sortRowsForOrder('articles', [
      { id: 'new-first', data: { status: 'published', publishedAt: '2024-03-01', order: 1 } },
      { id: 'new-second', data: { status: 'published', publishedAt: '2024-03-01', order: 2 } },
      { id: 'older', data: { status: 'published', publishedAt: '2024-01-01', order: 0 } },
    ] as AdminRecord[])
    expect(orderPositionOf(rows, 'new-first')).toBe(1)
    expect(orderPositionOf(rows, 'new-second')).toBe(2)
    expect(orderPositionOf(rows, 'older')).toBe(3)
    expect(orderPositionOf(rows, 'missing')).toBeNull()
  })

  it('rejects a reorder when the list or a stored position changed', () => {
    const rows = [
      { id: 'a', data: { order: 0 } },
      { id: 'b', data: { order: 1 } },
    ] as AdminRecord[]
    const expected = expectedOrderMap(rows)
    expect(verifyOrderSnapshot(rows, ['a', 'b'], expected)).toBeNull()
    expect(verifyOrderSnapshot(rows, ['b', 'a'], expected)).toBeNull()
    expect(verifyOrderSnapshot(rows, ['a', 'a'], expected)).toContain('duplicados')
    expect(verifyOrderSnapshot([...rows, { id: 'c', data: { order: 2 } }], ['a', 'b'], expected)).toContain('lista cambió')
    expect(verifyOrderSnapshot([{ id: 'a', data: { order: 0 } }], ['a'], expected)).toContain('lista cambió')
    expect(verifyOrderSnapshot([
      { id: 'a', data: { order: 1 } },
      { id: 'b', data: { order: 0 } },
    ], ['a', 'b'], expected)).toContain('otra sesión')
  })
})

describe('admin content requirements', () => {
  it('accepts a project with a monogram and no logo', () => {
    const project = fixtureDocuments.projects[0]!
    expect(issuesFor('projects', project)).toEqual([])
    expect((project.media as { type: string }).type).toBe('monogram')

    const logo = structuredClone(fixtureDocuments.projects[0]!) as Record<string, any>
    logo.media = {
      type: 'logo',
      src: '/images/projects/logo.png',
      width: 240,
      height: 240,
    }
    expect(issuesFor('projects', logo)).toEqual([])
    logo.media.surface = 'light'
    expect(issuesFor('projects', logo).some((issue) => issue.message.includes('surface'))).toBe(true)

    const cleaned = normalizeDraft('projects', logo) as Record<string, any>
    expect(cleaned.media).not.toHaveProperty('surface')
    expect(issuesFor('projects', cleaned)).toEqual([])
  })

  it('only allows repositories on public projects', () => {
    const project = structuredClone(fixtureDocuments.projects[0]!) as Record<string, any>
    expect(project.repos).toHaveLength(1)

    const privateDraft = normalizeDraft('projects', { ...project, visibility: 'private' }) as Record<string, any>
    expect(privateDraft).not.toHaveProperty('repos')
    expect(issuesFor('projects', privateDraft)).toEqual([])

    const publicDraft = normalizeDraft('projects', project) as Record<string, any>
    expect(publicDraft.repos).toHaveLength(1)
    expect(issuesFor('projects', publicDraft)).toEqual([])

    const privateWithRepos = structuredClone(project)
    privateWithRepos.visibility = 'private'
    const issue = issuesFor('projects', privateWithRepos).find((entry) => entry.path.join('.') === 'repos')
    expect(humanizeIssueMessage(issue?.message ?? '')).toBe('Los proyectos privados no admiten repositorios.')
  })

  it('rejects fields that belong to another section', () => {
    const blog = fixtureDocuments.siteSections.find((section) => section.sectionId === 'blog')!
    expect(issuesFor('siteSections', blog)).toEqual([])

    const blogWithAuthor = structuredClone(blog) as Record<string, any>
    blogWithAuthor.author = { name: 'Un autor', initials: 'UA', note: { es: 'Nota', en: 'Note' } }
    expect(issuesFor('siteSections', blogWithAuthor).some((issue) => issue.message.includes('author'))).toBe(true)

    const stack = structuredClone(fixtureDocuments.siteSections.find((section) => section.sectionId === 'stack')!) as Record<string, any>
    stack.copy.es.note = 'Una nota que ya no se lee'
    expect(issuesFor('siteSections', stack).some((issue) => issue.message.includes('note'))).toBe(true)

    const projects = structuredClone(fixtureDocuments.siteSections.find((section) => section.sectionId === 'projects')!) as Record<string, any>
    delete projects.copy.es.index
    expect(issuesFor('siteSections', projects).some((issue) => issue.path.includes('index'))).toBe(true)
  })

  it('accepts article cover alt text in only one language', () => {
    const article = structuredClone(fixtureDocuments.articles[0]!) as Record<string, any>
    article.cover.alt = { es: 'Portada del artículo' }
    expect(issuesFor('articles', article)).toEqual([])

    const draft = normalizeDraft('articles', article)
    expect((draft.cover as Record<string, any>).alt).toEqual({ es: 'Portada del artículo' })
    expect(issuesFor('articles', draft).some((issue) => issue.path.join('.').startsWith('cover.alt'))).toBe(false)
  })

  it('requires an icon only for technologies inside the stack', () => {
    const stackTechnology = structuredClone(fixtureDocuments.technologies[0]!) as Record<string, any>
    delete stackTechnology.icon
    expect(issuesFor('technologies', stackTechnology).some((issue) => issue.path.join('.') === 'icon')).toBe(true)

    const projectTechnology: Record<string, any> = { ...stackTechnology, icon: 'typescript' }
    delete projectTechnology.stackGroupId
    expect(issuesFor('technologies', projectTechnology)).toEqual([])
    expect(issuesFor('technologies', { ...projectTechnology, type: 'concept' })).toEqual([])
    delete projectTechnology.hoverColor
    expect(issuesFor('technologies', projectTechnology)).toEqual([])
  })
})

describe('admin preview mapping', () => {
  function previewFixtureBase() {
    const records = recordsForTests()
    const rows = (name: 'siteSettings' | 'siteSections' | 'stackGroups' | 'technologies' | 'experience' | 'projects' | 'education' | 'certifications' | 'articles' | 'reviews') =>
      (records[name] as { id: string; data: Record<string, unknown> }[]).map((row) => ({ id: row.id, data: row.data }))
    return normalizePreviewRecords({
      siteSettings: rows('siteSettings'),
      siteSections: rows('siteSections'),
      stackGroups: rows('stackGroups'),
      technologies: rows('technologies'),
      experience: rows('experience'),
      projects: rows('projects'),
      education: rows('education'),
      certifications: rows('certifications'),
      articles: rows('articles'),
      reviews: rows('reviews'),
    } as never)
  }

  it('builds the canonical public project through the shared preview model', () => {
    const data = recordsForTests().projects[0]!.data
    const model = buildPreviewModel(previewFixtureBase(), {
      collection: 'projects',
      id: FIXTURE_IDS.projectMvc,
      data,
    })
    const project = model.projects.find((entry) => entry.id === FIXTURE_IDS.projectMvc)!
    expect(project.title.es).toBe('Fixture Project')
    expect(project.tech).toContainEqual({ id: FIXTURE_IDS.techTypescript, label: 'TypeScript' })
    expect(project.media.type).toBe('monogram')
  })

  it('builds a public testimonial without exposing approval flags', () => {
    const data = recordsForTests().reviews[0]!.data
    const model = buildPreviewModel(previewFixtureBase(), {
      collection: 'reviews',
      id: FIXTURE_IDS.reviewFixture,
      data: { ...data, approved: true },
    })
    const testimonial = model.reviews.find((entry) => entry.anchorId === data.anchorId)!
    expect(testimonial.author.name).toBe('Andrea Rivas')
    expect(testimonial.author.email).toBe('andrea.rivas@example.com')
    expect(testimonial.rating).toBe(5)
    expect(testimonial).not.toHaveProperty('approved')
  })

  it('normalizes Firestore timestamps for preview transport', () => {
    const settings = structuredClone(recordsForTests().siteSettings[0]!.data) as Record<string, any>
    settings.createdAt = { seconds: 1_700_000_000, nanoseconds: 0 }
    settings.updatedAt = { toDate: () => new Date('2024-01-02T00:00:00.000Z') }
    const base = normalizePreviewRecords({
      siteSettings: [{ id: 'settings-id', data: settings }],
      siteSections: [],
      stackGroups: [],
      technologies: [],
      experience: [],
      projects: [],
      education: [],
      certifications: [],
      articles: [],
      reviews: [],
    } as never)
    expect(base.siteSettings[0]).toMatchObject({
      createdAt: '2023-11-14T22:13:20.000Z',
      updatedAt: '2024-01-02T00:00:00.000Z',
    })
  })

  it('does not disguise an incomplete cover as a valid cover or a fake monogram', () => {
    const data = structuredClone(recordsForTests().projects[0]!.data) as Record<string, any>
    data.media = {
      type: 'cover',
      light: '/images/p_access_light.png',
      dark: '',
      alt: { es: 'Portada clara', en: 'Light cover' },
      width: 1280,
      height: 800,
    }
    const model = buildPreviewModel(previewFixtureBase(), {
      collection: 'projects',
      id: FIXTURE_IDS.projectMvc,
      data,
    })
    const project = model.projects.find((entry) => entry.id === FIXTURE_IDS.projectMvc)!
    expect(project.media).toMatchObject({ type: 'monogram', label: '' })
  })
})

describe('article block catalog', () => {
  it('has a default document for every block type', () => {
    expect(blockTypes).toHaveLength(13)
    for (const type of blockTypes) {
      const block = defaultBlock(type)
      expect(block.type).toBe(type)
    }
  })
})

describe('record summaries', () => {
  it('builds deep links for modules and records', () => {
    expect(adminModuleHref('inicio')).toBe('/admin/')
    expect(adminModuleHref('articles')).toBe('/admin/?modulo=articles')
    expect(adminRecordHref('articles', 'hello world')).toBe('/admin/?modulo=articles&id=hello%20world')
  })

  it('surfaces article status and language chips', () => {
    const row = recordsForTests().articles[0]!
    const summary = recordSummary('articles', row)
    expect(summary.label).toBe('Artículo de prueba')
    expect(summary.status.label).toBe('Publicado')
    expect(summary.search).toContain('articulo de prueba')
  })

  it('surfaces project visibility, technology count and position', () => {
    const row = recordsForTests().projects[0]!
    const summary = recordSummary('projects', row)
    expect(summary.status.label).toBe('Público')
    expect(summary.meta).toContain('tecnologías')
    expect(summary.meta).toContain('Posición 1')
    expect(recordSummary('stackGroups', recordsForTests().stackGroups[0]!).meta).toBe('Posición 1')
  })
})
