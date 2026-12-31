import { describe, expect, it } from 'vitest'
import { FIXTURE_IDS, fixtureDocuments } from '../src/lib/server/fixtures'
import { currentPublicPath, recordSummary } from '../src/components/admin/lib/collections'
import { newTechnologyInGroup, relationOptions, technologiesInGroup } from '../src/components/admin/lib/taxonomy'
import type { AdminRecord } from '../src/lib/admin/validation'

const groups: AdminRecord[] = fixtureDocuments.stackGroups.map((data) => ({ id: data.id, data }))
const technologies: AdminRecord[] = fixtureDocuments.technologies.map((data) => ({ id: data.id, data }))

describe('admin stack taxonomy', () => {
  it('shows group names while preserving UUID values for references', () => {
    const options = relationOptions('stackGroups', groups)
    const groupName = fixtureDocuments.stackGroups[0]!.name.es
    expect(options).toContainEqual({ value: FIXTURE_IDS.groupBackend, label: groupName })
    expect(options[0]!.label).not.toContain(FIXTURE_IDS.groupBackend)
  })

  it('distinguishes groups with equal names by a short UUID suffix', () => {
    const duplicate = {
      id: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      data: { ...groups[0]!.data },
    }
    const options = relationOptions('stackGroups', [...groups, duplicate])
    expect(options.find((option) => option.value === duplicate.id)?.label).toContain('aaaaaaaa')
    expect(options.every((option) => !option.label.includes(duplicate.id))).toBe(true)
  })

  it('lists only the technologies belonging to a saved group', () => {
    const members = technologiesInGroup(technologies, FIXTURE_IDS.groupBackend)
    expect(members.map((item) => item.name)).toContain('Fixture Tech One')
    expect(members.map((item) => item.name)).toContain('Fixture Tech Two')
    expect(technologiesInGroup(technologies, '')).toEqual([])
  })

  it('preselects a saved group when creating a technology without altering the seed', () => {
    const seed = { type: 'concept', name: '' }
    const draft = newTechnologyInGroup(seed, FIXTURE_IDS.groupBackend)
    expect(draft).toMatchObject({ type: 'technology', stackGroupId: FIXTURE_IDS.groupBackend })
    expect(draft.hoverColor).toEqual({ dark: '#00a8f4', light: '#0068a8' })
    expect(seed.type).toBe('concept')
  })

  it('uses human-readable names in technology summaries', () => {
    const summary = recordSummary('technologies', technologies[0]!, (id) =>
      id === FIXTURE_IDS.groupBackend ? fixtureDocuments.stackGroups[0]!.name.es : 'no disponible')
    expect(summary.secondary).toContain(fixtureDocuments.stackGroups[0]!.name.es)
    expect(summary.secondary).not.toContain(FIXTURE_IDS.groupBackend)
  })

  it('only links to the public stack for technologies that belong to a group', () => {
    const stacked = technologies.find((row) => row.data.stackGroupId === FIXTURE_IDS.groupBackend)!
    expect(currentPublicPath('technologies', stacked)).toBe('/#stack')
    expect(currentPublicPath('technologies', { id: stacked.id, data: { ...stacked.data, stackGroupId: undefined } })).toBeNull()
    expect(currentPublicPath('technologies', { id: stacked.id, data: { ...stacked.data, type: 'concept', stackGroupId: undefined } })).toBeNull()
  })
})
