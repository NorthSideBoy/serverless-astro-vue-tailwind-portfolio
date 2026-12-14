import { describe, expect, it } from 'vitest'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { localizedAltSchema } from '../src/data/schemas/article/media'
import { articleSchema } from '../src/data/schemas/article/document'
import { educationSchema } from '../src/data/schemas/education'
import { experienceSchema } from '../src/data/schemas/experience'
import { projectSchema } from '../src/data/schemas/project'
import { technologySchema } from '../src/data/schemas/technology'
import {
  localizedRequirementDetail,
  optionalLocalizedDetail,
  requirementLabel,
  resolveFieldRequirement,
  setLocalizedValue,
} from '../src/components/admin/lib/fieldContract'

function clone<T>(value: T): T {
  return structuredClone(value)
}

describe('field requirement contract', () => {
  it('prefers an explicit requirement over the legacy booleans', () => {
    expect(resolveFieldRequirement({ required: true })).toBe('required')
    expect(resolveFieldRequirement({ optional: true })).toBe('optional')
    expect(resolveFieldRequirement({ required: true, requirement: 'conditional' })).toBe('conditional')
    expect(resolveFieldRequirement({})).toBeNull()
  })

  it('uses one vocabulary for badges', () => {
    expect(requirementLabel('required')).toBe('Requerido')
    expect(requirementLabel('optional')).toBe('Opcional')
    expect(requirementLabel('conditional')).toBe('Condicional')
    expect(localizedRequirementDetail('both')).toBe('ambos idiomas')
    expect(localizedRequirementDetail('one')).toBe('al menos un idioma')
    expect(optionalLocalizedDetail('both')).toBe('si lo añades, ambos idiomas')
    expect(optionalLocalizedDetail('one')).toBe('si lo añades, al menos un idioma')
  })
})

describe('localized values', () => {
  it('keeps an empty second language when both are required', () => {
    expect(setLocalizedValue({ es: 'Texto', en: 'Text' }, 'en', '', 'both'))
      .toEqual({ es: 'Texto', en: '' })
  })

  it('deletes an empty language when one language is enough', () => {
    expect(setLocalizedValue({ es: 'Texto', en: 'Text' }, 'en', '', 'one'))
      .toEqual({ es: 'Texto' })
    expect(setLocalizedValue({ es: '', en: '' }, 'es', 'Texto', 'one'))
      .toEqual({ es: 'Texto' })
  })

  it('matches the article cover alt schema: one language is enough, an empty string is not', () => {
    expect(localizedAltSchema.safeParse({ es: 'Texto alternativo' }).success).toBe(true)
    expect(localizedAltSchema.safeParse({ es: 'Texto alternativo', en: '' }).success).toBe(false)
    expect(localizedAltSchema.safeParse({}).success).toBe(false)
  })
})

describe('conditional requirements in the schemas', () => {
  it('accepts an ongoing experience and education period but not an empty month', () => {
    const experience = clone(fixtureDocuments.experience[0]!)
    expect(experienceSchema.safeParse({ ...experience, endMonth: null }).success).toBe(true)
    expect(experienceSchema.safeParse({ ...experience, endMonth: '' }).success).toBe(false)

    const education = clone(fixtureDocuments.education[0]!)
    expect(educationSchema.safeParse({ ...education, endYear: null }).success).toBe(true)
  })

  it('accepts absent optional project details but requires both languages once a detail exists', () => {
    const project = clone(fixtureDocuments.projects[0]!) as Record<string, any>
    for (const key of ['description', 'role', 'startMonth', 'endMonth', 'platforms', 'repos', 'code', 'meta']) delete project[key]
    project.experienceIds = []
    project.links = []
    expect(projectSchema.safeParse(project).success).toBe(true)

    expect(projectSchema.safeParse({ ...project, role: { es: 'Rol' } }).success).toBe(false)
  })

  it('validates project periods as month ranges with an optional ongoing end', () => {
    const project = clone(fixtureDocuments.projects[0]!) as Record<string, any>
    expect(projectSchema.safeParse({ ...project, endMonth: null }).success).toBe(true)
    expect(projectSchema.safeParse({ ...project, startMonth: '2024-08', endMonth: '2024-03' }).success).toBe(false)
    expect(projectSchema.safeParse({ ...project, startMonth: '2024-08', endMonth: '' }).success).toBe(false)

    const incomplete = { ...project }
    delete incomplete.startMonth
    expect(projectSchema.safeParse(incomplete).success).toBe(false)
  })

  it('requires an https link for technologies but not for concepts', () => {
    const technology = clone(fixtureDocuments.technologies[0]!) as Record<string, any>
    const concept = clone(technology)
    concept.type = 'concept'
    delete concept.stackGroupId
    for (const key of ['href', 'icon', 'customIcon', 'hoverColor']) delete concept[key]
    expect(technologySchema.safeParse(concept).success).toBe(true)

    const withoutHref = clone(technology)
    delete withoutHref.href
    expect(technologySchema.safeParse(withoutHref).success).toBe(false)
    expect(technologySchema.safeParse(technology).success).toBe(true)
  })

  it('requires a publication date only for published articles', () => {
    const article = clone(fixtureDocuments.articles[0]!) as Record<string, any>
    article.status = 'draft'
    delete article.publishedAt
    expect(articleSchema.safeParse(article).success).toBe(true)

    expect(articleSchema.safeParse({ ...article, status: 'published' }).success).toBe(false)
  })

  it('requires at least one complete translation', () => {
    const article = clone(fixtureDocuments.articles[0]!) as Record<string, any>
    expect(articleSchema.safeParse({ ...article, translations: {} }).success).toBe(false)
  })
})
