import type { Project } from './schemas/project'

export function firstProjectLink(project: Project) {
  return project.links[0]
}

export function publicProjectRepositories(project: Project) {
  return project.visibility === 'public' ? project.repos ?? [] : []
}
