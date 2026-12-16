import { describe, expect, it } from 'vitest'
import { projectPeriod } from '../src/data/dateLabels'
import { buildPreviewModel, normalizePreviewRecords, type PreviewBaseRecords } from '../src/components/admin/vue/preview/previewModel'
import { fixtureDocuments, FIXTURE_IDS } from '../src/lib/server/fixtures'

describe('project period', () => {
  it('formats full years compactly and other ranges by month', () => {
    expect(projectPeriod('2024-01', '2024-12')).toEqual({ es: '2024', en: '2024' })
    expect(projectPeriod('2024-03', '2024-08')).toEqual({
      es: 'MAR 2024 — AGO 2024',
      en: 'MAR 2024 — AUG 2024',
    })
    expect(projectPeriod('2024-03', null)).toEqual({
      es: 'MAR 2024 — EN CURSO',
      en: 'MAR 2024 — PRESENT',
    })
  })

  it('derives the public period from structured months in the editor preview', () => {
    const rows = (name: keyof typeof fixtureDocuments) => (fixtureDocuments[name] as Record<string, unknown>[]).map((data) => ({ id: String(data.id), data }))
    const base = normalizePreviewRecords({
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
    } as never) as PreviewBaseRecords
    const draft = structuredClone(fixtureDocuments.projects[0] as Record<string, unknown>)
    const model = buildPreviewModel(base, { collection: 'projects', id: FIXTURE_IDS.projectMvc, data: draft })
    const project = model.projects.find((entry) => entry.id === FIXTURE_IDS.projectMvc)!
    expect(project.period).toEqual({ es: '2024', en: '2024' })
    expect(project.startMonth).toBe('2024-01')
    expect(project.endMonth).toBe('2024-12')
  })
})
