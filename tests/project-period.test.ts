import { describe, expect, it } from 'vitest'
import { projectPeriod } from '../src/data/dateLabels'
import { previewProject } from '../src/components/admin/lib/preview'
import { fixtureDocuments } from '../src/lib/server/fixtures'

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
    const project = previewProject(fixtureDocuments.projects[0] as Record<string, unknown>, () => 'TypeScript')
    expect(project.period).toEqual({ es: '2024', en: '2024' })
    expect(project.startMonth).toBe('2024-01')
    expect(project.endMonth).toBe('2024-12')
  })
})
