import { describe, expect, it } from 'vitest'
import { sectionIds, siteSectionPayloadSchema } from '../src/data/schemas/siteSection'
import { siteSettingsPayloadSchema } from '../src/data/schemas/siteSettings'
import { sectionSeeds } from '../src/data/sectionSeeds'
import { buildDesiredContent, buildSectionDocument } from '../src/data/sectionMigration'

function legacyDocuments() {
  return sectionIds
    .filter((id) => id !== 'hero' && id !== 'about' && id !== 'services' && id !== 'skills' && id !== 'ai' && id !== 'contact')
    .map((id) => {
      const seed = structuredClone(sectionSeeds[id]) as Record<string, any>
      if (id === 'stack') {
        seed.es.note = 'Una nota antigua que ya no se lee.'
        seed.en.note = 'An old note that is no longer read.'
        seed.es.technologiesLabel = 'tecnologías'
        seed.es.areasLabel = 'áreas'
        seed.es.coreLabel = 'NÚCLEO'
        seed.en.technologiesLabel = 'technologies'
        seed.en.areasLabel = 'areas'
        seed.en.coreLabel = 'CORE'
      }
      if (id === 'experience') {
        seed.es.cv = 'Descargar CV'
        seed.es.reviewLabel = 'RESEÑA VINCULADA'
        seed.es.reviewsLabel = 'RESEÑAS VINCULADAS'
        seed.es.projectLabel = 'PROYECTO VINCULADO'
        seed.es.projectsLabel = 'PROYECTOS VINCULADOS'
        seed.en.cv = 'Download CV (ES)'
        seed.en.reviewLabel = 'LINKED REVIEW'
        seed.en.reviewsLabel = 'LINKED REVIEWS'
        seed.en.projectLabel = 'LINKED PROJECT'
        seed.en.projectsLabel = 'LINKED PROJECTS'
      }
      if (id === 'projects') {
        for (const locale of ['es', 'en'] as const) {
          seed[locale].moreEyebrow = seed[locale].more.eyebrow
          seed[locale].moreTitle = seed[locale].more.title
          seed[locale].moreLead = seed[locale].more.lead
          delete seed[locale].more
          delete seed[locale].index.eyebrow
        }
      }
      if (id === 'blog') {
        for (const locale of ['es', 'en'] as const) delete seed[locale].index.eyebrow
        return {
          slug: id,
          copy: seed,
          author: {
            name: 'Said Lucena',
            initials: 'SL',
            note: { es: 'Nota del autor.', en: 'Author note.' },
          },
        }
      }
      return { slug: id, copy: seed }
    })
}

describe('site content migration', () => {
  it('adds missing sections, removes dead fields and moves the author to settings', () => {
    const desired = buildDesiredContent(legacyDocuments(), null)
    expect(desired.sections.map((section) => section.sectionId)).toEqual([...sectionIds])
    expect(desired.sections.find(section => section.sectionId === 'ai')?.data.copy).toEqual(sectionSeeds.ai)

    for (const section of desired.sections) {
      expect(siteSectionPayloadSchema.safeParse(section.data).success).toBe(true)
    }
    expect(siteSettingsPayloadSchema.safeParse(desired.settings).success).toBe(true)

    const stack = desired.sections.find((section) => section.sectionId === 'stack')!.data as Record<string, any>
    expect(stack.copy.es.note).toBeUndefined()
    expect(stack.copy.es.technologiesLabel).toBeUndefined()
    expect(stack.copy.es.coreLabel).toBeUndefined()

    const experience = desired.sections.find((section) => section.sectionId === 'experience')!.data as Record<string, any>
    expect(experience.copy.es.cv).toBeUndefined()
    expect(experience.copy.es.projectLabel).toBeUndefined()
    expect(experience.copy.es.cvFile).toBeUndefined()

    const projects = desired.sections.find((section) => section.sectionId === 'projects')!.data as Record<string, any>
    expect(projects.copy.es.more.title).toBe(sectionSeeds.projects.es.more.title)
    expect(projects.copy.es.moreEyebrow).toBeUndefined()
    expect(projects.copy.es.index.eyebrow).toBe(sectionSeeds.projects.es.index.eyebrow)

    const blog = desired.sections.find((section) => section.sectionId === 'blog')!.data as Record<string, any>
    expect(blog.author).toBeUndefined()
    expect(blog.copy.es.index.eyebrow).toBe(sectionSeeds.blog.es.index.eyebrow)
    expect(desired.settings.author.note.es).toBe('Nota del autor.')
  })

  it('preserves a linked CV and its label while migrating legacy experience copy', () => {
    const migrated = buildSectionDocument('experience', {
      slug: 'experience',
      copy: {
        es: { eyebrow: 'EXPERIENCIA', title: 'Experiencia', cvAction: 'Descargar CV', cvFile: '/files/said-lucena-cv.pdf' },
        en: { eyebrow: 'EXPERIENCE', title: 'Experience', cvFile: 'not-a-file.pdf' },
      },
    }).data as Record<string, any>
    expect(migrated.copy.es.cvAction).toBe('Descargar CV')
    expect(migrated.copy.es.cvFile).toBe('/files/said-lucena-cv.pdf')
    expect(migrated.copy.en.cvFile).toBeUndefined()
  })

  it('keeps complete titles intact regardless of punctuation', () => {
    const migrated = buildSectionDocument('about', {
      slug: 'about',
      copy: {
        es: { eyebrow: 'HOLA', title: 'Hola, soy Said, desarrollador' },
        en: { eyebrow: 'HI', title: 'My work' },
      },
    }).data as Record<string, any>
    expect(migrated.copy.es.title).toBe('Hola, soy Said, desarrollador')
    expect(migrated.copy.en.title).toBe('My work')
  })

  it('adds the editorial body to legacy header-only sections', () => {
    const headers = {
      hero: { eyebrow: 'DOSSIER', statement: 'Statement', primary: 'Primary', secondary: 'Secondary' },
      about: { eyebrow: 'HOLA', title: 'Hola', titleAccent: 'soy Said', recordLabel: 'FICHA', rolesLabel: 'ROLES' },
      services: { eyebrow: 'SERVICIOS', title: 'Servicios', lead: 'Lead', primaryLabel: 'Principales', complementaryLabel: 'Complementarios', ctaAction: 'CTA' },
      skills: { eyebrow: 'HABILIDADES', title: 'Habilidades', lead: 'Lead', areasLabel: 'Áreas', areasAction: 'Activa', practicesLabel: 'Prácticas', closeAction: 'Cerrar' },
    } as const

    for (const [id, copy] of Object.entries(headers)) {
      const migrated = buildSectionDocument(id as keyof typeof headers, {
        slug: id,
        copy: { es: copy, en: copy },
      }).data as Record<string, any>
      const seed = sectionSeeds[id as keyof typeof headers].es as Record<string, any>
      if (id === 'hero') expect(migrated.copy.es.stats).toEqual(seed.stats)
      if (id === 'hero') expect(Array.isArray(migrated.copy.es.statement)).toBe(true)
      if (id === 'hero') expect(migrated.copy.es.primary).toBeUndefined()
      if (id === 'about') expect(migrated.copy.es.body).toEqual(seed.body)
      if (id === 'about') expect(migrated.copy.es.title).toBe('Hola, soy Said')
      if (id === 'about') expect(migrated.copy.es.recordLabel).toBeUndefined()
      if (id === 'services') expect(migrated.copy.es.primary).toEqual(seed.primary)
      if (id === 'skills') expect(migrated.copy.es.areas).toEqual(seed.areas)
      if (id === 'skills') expect(migrated.copy.es.areasAction).toBeUndefined()
    }
  })

  it('is idempotent on an already migrated graph', () => {
    const first = buildDesiredContent(legacyDocuments(), null)
    const second = buildDesiredContent(
      first.sections.map((section) => section.data),
      first.settings,
    )
    expect(second.sections).toEqual(first.sections)
    expect(second.settings).toEqual(first.settings)
  })
})
