/**
 * Shared relation audit for the content graph. The build validation and the
 * CMS health panel use the same traversal so a broken reference is reported
 * identically in both places.
 */
export type RelationAuditSource = 'technologies' | 'experience' | 'projects' | 'reviews'
export type RelationReference = 'stackGroup' | 'technology' | 'experience' | 'project'

export type RelationIssue = {
  source: RelationAuditSource
  id: string
  reference: RelationReference
  missingId: string
  index?: number
}

export function auditContentRelations(input: {
  stackGroups: readonly { id: string }[]
  technologies: readonly { id: string; stackGroupId?: string | null }[]
  experience: readonly { id: string; tech: readonly { id: string }[] }[]
  projects: readonly { id: string; experienceIds: readonly string[]; tech: readonly { id: string }[] }[]
  reviews: readonly { id: string; experienceIds: readonly string[]; projectIds: readonly string[] }[]
}): RelationIssue[] {
  const issues: RelationIssue[] = []
  const stackGroupIds = new Set(input.stackGroups.map((group) => group.id))
  const technologyIds = new Set(input.technologies.map((technology) => technology.id))
  const experienceIds = new Set(input.experience.map((entry) => entry.id))
  const projectIds = new Set(input.projects.map((project) => project.id))

  for (const technology of input.technologies) {
    if (technology.stackGroupId && !stackGroupIds.has(technology.stackGroupId)) {
      issues.push({
        source: 'technologies',
        id: technology.id,
        reference: 'stackGroup',
        missingId: technology.stackGroupId,
      })
    }
  }

  for (const entry of input.experience) {
    entry.tech.forEach((reference, index) => {
      if (!technologyIds.has(reference.id)) {
        issues.push({
          source: 'experience',
          id: entry.id,
          reference: 'technology',
          missingId: reference.id,
          index,
        })
      }
    })
  }

  for (const project of input.projects) {
    project.tech.forEach((reference, index) => {
      if (!technologyIds.has(reference.id)) {
        issues.push({
          source: 'projects',
          id: project.id,
          reference: 'technology',
          missingId: reference.id,
          index,
        })
      }
    })
    for (const experienceId of project.experienceIds) {
      if (!experienceIds.has(experienceId)) {
        issues.push({
          source: 'projects',
          id: project.id,
          reference: 'experience',
          missingId: experienceId,
        })
      }
    }
  }

  for (const review of input.reviews) {
    for (const experienceId of review.experienceIds) {
      if (!experienceIds.has(experienceId)) {
        issues.push({
          source: 'reviews',
          id: review.id,
          reference: 'experience',
          missingId: experienceId,
        })
      }
    }
    for (const projectId of review.projectIds) {
      if (!projectIds.has(projectId)) {
        issues.push({
          source: 'reviews',
          id: review.id,
          reference: 'project',
          missingId: projectId,
        })
      }
    }
  }

  return issues
}
