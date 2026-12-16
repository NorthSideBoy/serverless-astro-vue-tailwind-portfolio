import type { Article } from './schemas/article'
import type { CertificationEntry } from './schemas/certification'
import type { EducationEntry } from './schemas/education'
import type { ExperienceEntry } from './schemas/experience'
import type { Project } from './projects'
import type { StackGroup } from './schemas/stackGroup'
import type { Technology } from './schemas/technology'
import type { SiteSections } from './schemas/siteSection'
import type { SiteSettings } from './schemas/siteSettings'
import type { ContentGraph } from './schemas/graph'
import type { Testimonial } from './testimonials'
import { hasMediaPrefix } from './mediaPaths'
import { sortReviewDocuments } from './reviews'
import {
  toArticle,
  toCertification,
  toEducation,
  toExperience,
  toProject,
  toPublicTestimonial,
  toSiteSections,
  toSiteSettings,
} from './mappers'

/**
 * The canonical public view model. Both the static build and the CMS preview
 * consume this shape so a document is mapped, filtered, ordered and resolved
 * through exactly the same code path before it reaches the public views.
 */
export type PublicContentModel = {
  settings: SiteSettings
  sections: SiteSections
  groups: StackGroup[]
  technologies: Technology[]
  experience: ExperienceEntry[]
  projects: Project[]
  education: EducationEntry[]
  certifications: CertificationEntry[]
  articles: Article[]
  reviews: Testimonial[]
}

const sort = <T extends { order: number }>(items: readonly T[]): T[] =>
  [...items].sort((a, b) => a.order - b.order)

/** Build the public model from an already validated graph. Media stays unresolved. */
export function buildPublicContentModel(graph: ContentGraph): PublicContentModel {
  const settings = toSiteSettings(graph.siteSettings)
  const today = new Date().toISOString().slice(0, 10)
  return {
    settings,
    sections: toSiteSections(graph.siteSections),
    groups: sort(graph.stackGroups),
    technologies: sort(graph.technologies),
    experience: sort(graph.experience).map((item) => toExperience(item, graph.technologies)),
    projects: sort(graph.projects).map((item) => toProject(item, graph.technologies)),
    education: sort(graph.education).map(toEducation),
    certifications: sort(graph.certifications).map(toCertification),
    articles: sort(graph.articles)
      .filter((item) => item.status === 'published'
        && (!item.scheduledFor || item.scheduledFor <= today))
      .map((item) => toArticle(item, settings.author)),
    reviews: sortReviewDocuments(graph.reviews).map(toPublicTestimonial),
  }
}

/**
 * Prefix R2 object paths with the public media origin. The same recursive
 * pass is used by the build and by the admin preview so nested images,
 * galleries, files, covers, avatars and icons resolve identically.
 */
export function resolvePublicMedia<T>(value: T, base: string): T {
  const prefix = base.replace(/\/+$/, '')
  if (!prefix) return value
  const visit = (input: unknown): unknown => {
    if (typeof input === 'string') return hasMediaPrefix(input) ? prefix + input : input
    if (Array.isArray(input)) return input.map(visit)
    if (input && typeof input === 'object') {
      return Object.fromEntries(
        Object.entries(input).map(([key, item]) => [key, visit(item)]),
      )
    }
    return input
  }
  return visit(value) as T
}
