import { describe, expect, it } from 'vitest'
import { sectionSeeds } from '../src/data/sectionSeeds'
import { buildSectionDocument } from '../src/data/sectionMigration'
import { sectionCopySchemas, sectionIds, siteSectionPayloadSchema, type SiteSections } from '../src/data/schemas/siteSection'
import { publicSections, selectedIndex } from '../src/data/sections/presentation'
import { sectionDefinitions } from '../src/data/sections/definitions'
import { normalizeDraft } from '../src/components/admin/lib/factories'
import { newSectionRow, preserveSelection } from '../src/components/admin/lib/sectionRows'
import { currentPublicPath } from '../src/components/admin/lib/collections'
import { issueSummary } from '../src/components/admin/lib/validation'
import { buildPreviewModel, normalizePreviewRecords, previewSectionDraft } from '../src/components/admin/vue/preview/previewModel'
import { FIXTURE_IDS } from '../src/lib/server/fixtures'

describe('edición de Inicio', () => {
  it('permite omitir los campos secundarios sin crear filas ni recuperar las etiquetas originales', () => {
    const minimal = { title: 'Contacto' }
    const contact = sectionCopySchemas.contact.parse(minimal)
    expect(contact).toMatchObject({ lead: [], question: '', paragraph: [], badges: [] })
    const copy = { es: contact, en: sectionSeeds.contact.en }
    expect(buildSectionDocument('contact', { copy }).data.copy).toEqual(copy)
    expect(sectionCopySchemas.contact.parse({ ...minimal, question: 'Hablemos' }).question).toBe('Hablemos')
    expect(sectionCopySchemas.contact.safeParse({ title: '   ' }).success).toBe(false)
    expect(sectionCopySchemas.hero.safeParse({ statement: [{ type: 'break' }] }).success).toBe(false)
  })

  it('convierte los títulos antiguos una sola vez y conserva la puntuación libre', () => {
    const original = {
      sectionId: 'about',
      copy: {
        es: { ...sectionSeeds.about.es, title: 'Hola', titleAccent: 'soy Said' },
        en: { ...sectionSeeds.about.en, emphasis: { start: 4, end: 12 } },
      },
    }
    const draft = normalizeDraft('siteSections', original)
    expect(draft.copy).toEqual(sectionSeeds.about)
    expect(normalizeDraft('siteSections', draft).copy).toEqual(draft.copy)
    expect(original.copy.es.title).toBe('Hola')
    expect(buildSectionDocument('about', original).data.copy).toEqual(sectionSeeds.about)
    const about = { title: 'Así trabajo: diseño, pruebo y publico', body: sectionSeeds.about.es.body }
    expect(sectionCopySchemas.about.parse(about)).toMatchObject({ ...about, roles: [], facts: [] })
    expect(sectionCopySchemas.about.safeParse({ ...about, title: 'a'.repeat(163) }).success).toBe(false)
    for (const body of [[{ type: 'divider' }], [{ type: 'paragraph', segments: [{ type: 'break' }] }]]) {
      expect(sectionCopySchemas.about.safeParse({ ...about, body }).success).toBe(false)
    }
  })

  it('mantiene los datos ocultos fuera de las propiedades públicas sin modificar el borrador', () => {
    const copy: SiteSections = structuredClone(sectionSeeds)
    copy.about.es.hidden = ['facts']
    copy.contact.es.hidden = ['question', 'badges']
    copy.projects.es.hidden = ['index.lead']
    copy.experience.es.cvFile = '/files/said-lucena-cv.pdf'
    copy.experience.es.hidden = ['cv']
    const output = publicSections(copy)
    expect(output.about.es.facts).toEqual([])
    expect(output.contact.es.question).toBe('')
    expect(output.contact.en).toEqual(copy.contact.en)
    expect(output.projects.es.index.lead).toEqual([])
    expect(output.experience.es.cvFile).toBeUndefined()
    expect(copy.about.es.facts).toEqual(sectionSeeds.about.es.facts)
    expect(copy.contact.es.question).toBeTruthy()
    expect(copy.experience.es.cvFile).toBe('/files/said-lucena-cv.pdf')
  })

  it('acepta cantidades variables y mantiene el mínimo funcional', () => {
    const { hero, skills, services } = sectionSeeds
    for (const length of [0,1,2]) expect(sectionCopySchemas.hero.parse({ ...hero.es, stats: hero.es.stats.slice(0,length) }).stats).toHaveLength(length)
    expect(sectionCopySchemas.services.parse({ ...services.es, complementary: [] }).complementary).toEqual([])
    expect(sectionCopySchemas.services.safeParse({ ...services.es, primary: [] }).success).toBe(false)
    for (const count of [1,2,3,4,5,6]) {
      const areas = Array.from({ length: count }, () => skills.es.areas[0])
      expect(sectionCopySchemas.skills.safeParse({ ...skills.es, areas, practices: [] }).success).toBe(count >= 2 && count <= 5)
    }
  })

  it('permite listas independientes y conserva los iconos y la selección al reordenar', () => {
    const copy: SiteSections['skills'] = structuredClone(sectionSeeds.skills)
    const { es, en } = copy
    expect(selectedIndex(es.areas, 2)).toBe(2)
    preserveSelection('areas', es.areas)
    es.areas.unshift(es.areas.splice(2, 1)[0]!)
    expect(selectedIndex(es.areas, 2)).toBe(0)
    es.areas.pop()
    expect(selectedIndex(en.areas, 2)).toBe(2)
    preserveSelection('practices', es.practices)
    es.practices.reverse()
    expect(es.practices.at(-1)?.icon).toBe('shield-check')
    expect(en).toEqual(sectionSeeds.skills.en)
    const payload = { sectionId: 'skills', copy }
    expect(siteSectionPayloadSchema.parse(payload)).toEqual(payload)
    expect(buildSectionDocument('skills', payload).data).toEqual(payload)
    es.areas[1]!.selected = true
    expect(siteSectionPayloadSchema.safeParse(payload).error?.issues[0]?.path).toEqual(['copy', 'es', 'areas'])
  })

  it('descarta los identificadores antiguos al abrir, previsualizar y migrar listas', () => {
    const copy = structuredClone(sectionSeeds.skills)
    const legacy = {
      sectionId: 'skills',
      copy: { ...copy, es: { ...copy.es, areas: copy.es.areas.map(row => ({ ...row, uid: crypto.randomUUID() })) } },
    }
    expect(normalizeDraft('siteSections', legacy).copy).toEqual(copy)
    expect(buildSectionDocument('skills', legacy).data.copy).toEqual(copy)
    const preview = buildPreviewModel(normalizePreviewRecords({}), {
      id: FIXTURE_IDS.sections.skills, collection: 'siteSections', data: legacy,
    })
    expect(preview.sections.skills.es.areas[0]).not.toHaveProperty('uid')
    expect(legacy.copy.es.areas[0]).toHaveProperty('uid')
  })

  it('crea campos enriquecidos como listas y localiza los errores anidados', () => {
    const fields = sectionDefinitions.services.groups.flatMap(group => group.fields).find(f => f.key === 'primary')!.itemFields!
    expect(newSectionRow(fields)).toEqual({ title: '', description: [], scope: [] })
    const aiFields = sectionDefinitions.ai.groups.flatMap(group => group.fields).find(f => f.key === 'method')!.itemFields!
    expect(newSectionRow(aiFields)).toEqual({ title: '', description: [], tech: [] })
    const copy = structuredClone(sectionSeeds.skills)
    copy.es.areas[1]!.decision = ''
    const result = siteSectionPayloadSchema.safeParse({ sectionId: 'skills', copy })
    expect(issueSummary(result.error!.issues)).toContain('ES · Áreas · 2 · Título del contenido')
  })

  it('aísla los nodos inválidos de la vista previa y respeta la superficie publicada', () => {
    function preview(sectionId: 'about' | 'services', fields: Record<string, unknown>) {
      const copy = sectionSeeds[sectionId]
      return buildPreviewModel(normalizePreviewRecords({}), {
        id: FIXTURE_IDS.sections[sectionId], collection: 'siteSections',
        data: { sectionId, copy: { es: { ...copy.es, ...fields }, en: copy.en } },
      }).sections
    }
    expect(preview('about', { body: [{ type: 'paragraph', segments: [{ type: 'footnoteRef', id: 'nota' }] }] }).about.es.body).toEqual([])
    const about = preview('about', { title: 'Hola', titleAccent: 'soy Said', body: [] }).about.es
    expect(about.title).toBe('Hola, soy Said')
    expect(about).not.toHaveProperty('titleAccent')
    expect(preview('services', { primary: [{ description: '' }] }).services.es.primary[0]?.description).toEqual([])
    const row = { id: FIXTURE_IDS.sections.projects, data: { sectionId: 'projects' } }
    expect(currentPublicPath('siteSections', row, 'en', 'home')).toBe('/en/#projects')
    expect(currentPublicPath('siteSections', row, 'en', 'seo')).toBe('/en/projects/')
  })

  it('admite los campos opcionales definidos por el editor en cada esquema', () => {
    for (const id of sectionIds) {
      const draft: Record<string, any> = structuredClone(sectionSeeds[id].es)
      for (const group of sectionDefinitions[id].groups) {
        for (const field of group.fields) {
          const parent = group.path ? draft[group.path] : draft
          if (!field.optional || field.key in parent) continue
          parent[field.key] = field.type === 'pdf' ? '/files/said-lucena-cv.pdf' : field.type === 'localized-rich-text' ? [] : 'Texto'
        }
      }
      expect(sectionCopySchemas[id].parse(draft)).toMatchObject(draft)
    }
  })

  it('comparte los registros vinculados entre previsualizaciones y respeta la visibilidad por idioma', () => {
    const records = normalizePreviewRecords({})
    const base = buildPreviewModel(records)
    const copy: SiteSections['blog'] = structuredClone(sectionSeeds.blog)
    copy.es.hidden = ['index.lead']
    const draft = {
      collection: 'siteSections' as const, id: FIXTURE_IDS.sections.blog,
      data: { sectionId: 'blog', copy },
    }
    const preview = previewSectionDraft(base, records.siteSections, draft)
    expect(preview.articles).toBe(base.articles)
    expect(preview.sections).toEqual(buildPreviewModel(records, draft).sections)
    expect(preview.sections.blog.es.index.lead).toEqual([])
    expect(preview.sections.blog.en.index.lead).toEqual(copy.en.index.lead)
  })
})
