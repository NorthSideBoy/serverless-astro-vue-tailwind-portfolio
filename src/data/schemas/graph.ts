import type { ArticleDocument } from './article'
import type { CertificationDocument } from './certification'
import type { EducationDocument } from './education'
import type { ExperienceDocument } from './experience'
import type { ProjectDocument } from './project'
import type { ReviewDocument } from './review'
import { sectionIds, type SiteSectionDocument } from './siteSection'
import type { SiteSettings } from './siteSettings'
import type { StackGroup } from './stackGroup'
import type { Technology } from './technology'
import { auditContentRelations, type RelationIssue } from '../relationAudit'

export interface ContentGraph {
  siteSettings: SiteSettings[]
  siteSections: SiteSectionDocument[]
  stackGroups: StackGroup[]
  technologies: Technology[]
  experience: ExperienceDocument[]
  projects: ProjectDocument[]
  education: EducationDocument[]
  certifications: CertificationDocument[]
  articles: ArticleDocument[]
  reviews: ReviewDocument[]
}

function relationMessage(issue: RelationIssue): string {
  if (issue.source === 'technologies') {
    return `technology ${issue.id}: stackGroupId does not resolve`
  }
  if (issue.reference === 'technology') {
    const name = issue.source === 'experience' ? 'experience' : issue.source === 'siteSections' ? 'siteSections' : 'project'
    return `${name} ${issue.id}: unknown tech[${issue.index ?? 0}].id ${issue.missingId}`
  }
  if (issue.reference === 'experience') {
    const name = issue.source === 'projects' ? 'project' : 'review'
    return `${name} ${issue.id}: unknown experienceId ${issue.missingId}`
  }
  return `review ${issue.id}: unknown projectId ${issue.missingId}`
}

function hasNestedArray(value: unknown): boolean {
  if (Array.isArray(value)) {
    return value.some((entry) => Array.isArray(entry) || hasNestedArray(entry))
  }
  if (value && typeof value === 'object') {
    return Object.values(value).some(hasNestedArray)
  }
  return false
}

function checkOrder(name: string, documents: { order?: number }[], issues: string[]) {
  const orders = documents
    .map((document) => document.order)
    .filter((order): order is number => order !== undefined)
  if (new Set(orders).size !== orders.length) issues.push(`${name}: duplicate order values`)
}

export function validateContentGraph(graph: ContentGraph): string[] {
  const issues: string[] = []

  if (graph.siteSettings.length !== 1) {
    issues.push('siteSettings: expected exactly one settings document')
  }

  const sectionIdsFound = graph.siteSections.map((section) => section.sectionId)

  if (graph.siteSections.length !== sectionIds.length) {
    issues.push(`siteSections: expected exactly ${sectionIds.length} section documents`)
  }
  if (new Set(sectionIdsFound).size !== sectionIdsFound.length) {
    issues.push('siteSections: duplicate section IDs')
  }
  for (const id of sectionIds) {
    if (!sectionIdsFound.includes(id)) issues.push(`siteSections: missing "${id}"`)
  }
  const articleSlugs = graph.articles.map((article) => article.slug)
  if (new Set(articleSlugs).size !== articleSlugs.length) {
    issues.push('articles: duplicate public slugs')
  }

  for (const [name, documents] of [
    ['stackGroups', graph.stackGroups],
    ['technologies', graph.technologies],
    ['experience', graph.experience],
    ['projects', graph.projects],
    ['education', graph.education],
    ['certifications', graph.certifications],
    ['articles', graph.articles],
    ['reviews', graph.reviews],
  ] as const) {
    checkOrder(name, documents, issues)
    const ids = documents.map((document) => document.id)
    if (new Set(ids).size !== ids.length) issues.push(`${name}: duplicate IDs`)
  }

  issues.push(...auditContentRelations({
    stackGroups: graph.stackGroups,
    technologies: graph.technologies,
    experience: graph.experience,
    projects: graph.projects,
    reviews: graph.reviews,
    siteSections: graph.siteSections,
  }).map(relationMessage))

  const reviewAnchors = graph.reviews.map((review) => review.anchorId)
  if (new Set(reviewAnchors).size !== reviewAnchors.length) {
    issues.push('reviews: duplicate public anchor IDs')
  }

  const allDocuments = [
    ...graph.siteSettings,
    ...graph.siteSections,
    ...graph.stackGroups,
    ...graph.technologies,
    ...graph.experience,
    ...graph.projects,
    ...graph.education,
    ...graph.certifications,
    ...graph.articles,
    ...graph.reviews,
  ]

  if (allDocuments.some(hasNestedArray)) {
    issues.push('content: nested arrays are not supported by Firestore Standard')
  }

  return issues
}
