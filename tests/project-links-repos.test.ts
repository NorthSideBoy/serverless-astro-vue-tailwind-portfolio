import { describe, expect, it } from 'vitest'
import { firstProjectLink, publicProjectRepositories } from '../src/data/projectLinks'
import { projectSchema, type Project } from '../src/data/schemas/project'
import { fixtureDocuments } from '../src/lib/server/fixtures'

describe('project links and repositories', () => {
  it('keeps links ordered without kind or primary and structures repositories', () => {
    const project = structuredClone(fixtureDocuments.projects[0]) as unknown as Project
    expect(firstProjectLink(project)?.href).toBe('https://example.com/fixture-demo')
    expect(publicProjectRepositories(project)).toEqual([
      { name: 'NorthSideBoy/mvc-boilerplate', href: 'https://github.com/NorthSideBoy/mvc-boilerplate' },
    ])
    expect(publicProjectRepositories({ ...project, visibility: 'private' })).toEqual([])

    expect(projectSchema.safeParse(project).success).toBe(true)
    const privateProject: Record<string, unknown> = { ...project, visibility: 'private' }
    delete privateProject.repos
    expect(projectSchema.safeParse(privateProject).success).toBe(true)
    const rejected = projectSchema.safeParse({
      ...privateProject,
      repos: [{ name: 'private/repo', href: 'https://github.com/example/private' }],
    })
    expect(rejected.success).toBe(false)
    if (!rejected.success) {
      expect(rejected.error.issues.some(
        (issue) => issue.path.join('.') === 'repos' && issue.message === 'Private projects cannot have repositories',
      )).toBe(true)
    }
    expect(projectSchema.safeParse({ ...privateProject, repos: [] }).success).toBe(false)
    expect(projectSchema.safeParse({
      ...project,
      links: [{ kind: 'code', href: 'https://example.com/code', label: { es: 'Código', en: 'Code' }, primary: true }],
    }).success).toBe(false)
    expect(projectSchema.safeParse({
      ...project,
      repos: [{ name: 'missing-url' }],
    }).success).toBe(false)
    expect(projectSchema.safeParse({
      ...project,
      repos: [{ name: 'demo', href: 'https://example.com/fixture-demo' }],
    }).success).toBe(false)
    expect(projectSchema.safeParse({
      ...project,
      repos: [
        { name: 'one', href: 'https://github.com/example/one' },
        { name: 'two', href: 'https://github.com/example/one/' },
      ],
    }).success).toBe(false)
  })
})
