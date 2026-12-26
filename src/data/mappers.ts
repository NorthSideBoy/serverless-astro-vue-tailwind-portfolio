import { publicSections } from './sections/presentation'
import type { ArticleDocument, Article } from './schemas/article'
import type { Author } from './schemas/author'
import type { CertificationDocument, CertificationEntry } from './schemas/certification'
import type { ProjectDocument, Project } from './schemas/project'
import type { ExperienceDocument, ExperienceEntry } from './schemas/experience'
import type { Technology, TechnologyReference } from './schemas/technology'
import type { EducationDocument, EducationEntry } from './schemas/education'
import type { ReviewDocument, ReviewTimestamp } from './schemas/review'
import type { Testimonial } from './testimonials'
import { initialsFromName } from './reviews'
import { experiencePeriod, educationPeriod, certificationDate, projectPeriod } from './dateLabels'
import { sectionIds, type SiteSectionDocument, type SiteSections } from './schemas/siteSection'
import type { SiteSettings } from './schemas/siteSettings'
import { ContentValidationError } from './schemas/errors'

function technologyReferences(
  references: TechnologyReference[],
  technologies: readonly Technology[],
  collection: string,
  documentId: string,
) {
  const byId = new Map(technologies.map((technology) => [technology.id, technology.name]))
  return references.map((reference, index) => {
    const name = byId.get(reference.id)
    if (!name) {
      throw new ContentValidationError(collection, [
        { path: `${documentId}.tech.${index}.id`, message: `Unknown technology: ${reference.id}` },
      ])
    }
    return { id: reference.id, label: reference.label ?? name }
  })
}

export function toExperience(
  document: ExperienceDocument,
  technologies: readonly Technology[],
): ExperienceEntry {
  return {
    ...document,
    tech: technologyReferences(document.tech, technologies, 'experience', document.id),
    period: experiencePeriod(document.startMonth, document.endMonth),
  }
}

export function toEducation(document: EducationDocument): EducationEntry {
  return { ...document, period: educationPeriod(document.startYear, document.endYear) }
}

export function toProject(document: ProjectDocument, technologies: readonly Technology[]): Project {
  return {
    ...document,
    ...(document.startMonth
      ? { period: projectPeriod(document.startMonth, document.endMonth ?? null) }
      : {}),
    tech: technologyReferences(document.tech, technologies, 'projects', document.id),
  }
}

export function toArticle(document: ArticleDocument, author: Author): Article {
  if (document.status !== 'published')
    throw new Error('Draft articles cannot be displayed publicly')
  return { ...document, author }
}

export function toSiteSettings(documents: readonly SiteSettings[]): SiteSettings {
  if (documents.length !== 1) {
    throw new ContentValidationError('siteSettings', [
      { path: '(document)', message: 'Expected a single settings document' },
    ])
  }
  return documents[0]!
}

function reviewTimestampToIso(value: ReviewTimestamp): string {
  return typeof value === 'string'
    ? new Date(value).toISOString()
    : value.toDate().toISOString()
}

export function toPublicTestimonial(document: ReviewDocument): Testimonial {
  const { photo, photoUrl, photoFocus, photoZoom, ...author } = document.author
  return {
    anchorId: document.anchorId,
    locale: document.locale,
    author: {
      provider: author.provider,
      name: author.name,
      email: author.email,
      photo: document.source === 'editorial' ? photo ?? photoUrl ?? null : photoUrl ?? null,
      ...(document.source === 'editorial' && photoFocus ? { photoFocus } : {}),
      ...(document.source === 'editorial' && photoZoom !== undefined ? { photoZoom } : {}),
      initials: initialsFromName(author.name),
      roles: author.roles,
    },
    rating: document.rating,
    quote: document.quote,
    experienceIds: document.experienceIds,
    projectIds: document.projectIds,
    createdAt: reviewTimestampToIso(document.createdAt),
  }
}

export function toCertification(document: CertificationDocument): CertificationEntry {
  return { ...document, date: certificationDate(document.issuedMonth) }
}

export function toSiteSections(documents: SiteSectionDocument[]): SiteSections {
  const ids = documents.map((document) => document.sectionId)
  if (
    ids.length !== sectionIds.length ||
    new Set(ids).size !== sectionIds.length ||
    sectionIds.some((id) => !ids.includes(id))
  ) {
    throw new ContentValidationError('siteSections', [
      { path: '(document)', message: 'Expected each required section exactly once' },
    ])
  }
  return publicSections(Object.fromEntries(
    documents.map((document) => [document.sectionId, document.copy]),
  ) as SiteSections)
}
