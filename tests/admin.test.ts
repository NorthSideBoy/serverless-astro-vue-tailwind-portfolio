import { describe, expect, it } from 'vitest'
import { FIXTURE_IDS, fixtureDocuments } from '../src/lib/server/fixtures'
import { describeAdminError } from '../src/lib/admin/errors'
import {
  validateEditorialChange,
  validateRecord,
  type AdminRecord,
} from '../src/lib/admin/validation'
import type { CollectionName } from '../src/data/schemas/registry'

const load = async (name: CollectionName): Promise<AdminRecord[]> =>
  fixtureDocuments[name].map((data) => ({
    id: String((data as { id: string }).id),
    data: data as Record<string, unknown>,
  }))

describe('direct CMS validation', () => {
  it('rejects incomplete or unexpected fields', () => {
    expect(validateRecord('projects', 'draft', { id: 'draft' }).error).toBeTruthy()
    expect(validateRecord('siteSections', 'projects', {
      ...fixtureDocuments.siteSections[2],
      injected: true,
    }).error).toBeTruthy()
  })

  it('requires the Firestore document ID and the data ID to match', () => {
    const project = fixtureDocuments.projects[0]!
    expect(validateRecord('projects', 'different-id', project).error).toContain('id')
  })

  it('refuses deletion when another record still references it', async () => {
    const issues = await validateEditorialChange(load, 'experience', FIXTURE_IDS.experienceRole)
    expect(issues.length).toBeGreaterThan(0)
  })

  it('accepts a valid standalone edit', async () => {
    const education = fixtureDocuments.education[0]!
    const issues = await validateEditorialChange(
      load,
      'education',
      education.id,
      { ...education, institution: 'Updated University' },
    )
    expect(issues).toEqual([])
  })

  it('turns Firestore permission errors into actionable Spanish copy', () => {
    const denied = Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' })
    expect(describeAdminError(denied, 'fallback')).toContain('permiso')
    expect(describeAdminError(new Error('Documento inválido'), 'fallback')).toBe('Documento inválido')
    expect(describeAdminError(undefined, 'fallback')).toBe('fallback')
  })
})
