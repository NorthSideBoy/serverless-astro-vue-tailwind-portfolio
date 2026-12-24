import type { SiteSettings } from '@/data/schemas/siteSettings'
import type { StackGroup } from '@/data/schemas/stackGroup'
import type { StackTechnology, Technology } from '@/data/schemas/technology'
import type { ExperienceEntry } from '@/data/schemas/experience'
import type { EducationEntry } from '@/data/schemas/education'
import type { CertificationEntry } from '@/data/schemas/certification'
import type { Project } from '@/data/schemas/project'
import type { Article } from '@/data/schemas/article'
import type { ReviewDocument } from '@/data/schemas/review'
import type { Testimonial } from '@/data/testimonials'
import { sortReviewDocuments } from '@/data/reviews'
import {
  toArticle,
  toCertification,
  toEducation,
  toExperience,
  toProject,
  toPublicTestimonial,
  toSiteSettings,
} from '@/data/mappers'
import type { SectionId } from '@/data/schemas/siteSection'
import { normalizeLegacyEditorialDocument } from '@/data/schemas/legacy'
import { resolvePublicMedia } from '@/data/publicContent'
import { prepareArticleForSave } from '@/lib/admin/articleDates'
import { resolvePreviewIconPath } from './previewTechIcons'
import {
  buildSectionModels,
  previewCollections,
  replaceOverride,
  sortByOrder,
  timestampIso,
  tolerantArticle,
  tolerantCertification,
  tolerantEducation,
  tolerantExperience,
  tolerantGroup,
  tolerantProject,
  tolerantSettings,
  tolerantTechnology,
  tolerantTestimonial,
  text,
  validDocument,
  type PlainDoc,
  type PreviewBaseRecords,
  type PreviewContentModel,
  type PreviewOverride,
} from './previewNormalizers'

export type { PreviewBaseRecords, PreviewContentModel, PreviewOverride } from './previewNormalizers'
export { normalizePreviewRecords } from './previewNormalizers'

/** Section edits leave the linked records intact. Reuse them while typing. */
export function previewSectionDraft(
  base: PreviewContentModel,
  records: PlainDoc[],
  draft: PreviewOverride,
): PreviewContentModel {
  const docs = replaceOverride(records, draft)
  const id = text(draft.data.sectionId) || text(draft.data.slug)
  const sections = buildSectionModels(docs, id as SectionId)
  return { ...base, sections: resolvePublicMedia(sections, String(import.meta.env.PUBLIC_MEDIA_URL ?? '')) }
}

/**
 * Build the public view model for the preview panel. Valid documents pass
 * through the canonical mappers; only the edited draft can take a tolerant
 * path, and even then no visible placeholder content is invented.
 */
export function buildPreviewModel(
  base: PreviewBaseRecords,
  override?: PreviewOverride,
): PreviewContentModel {
  const working = Object.fromEntries(
    previewCollections.map((name) => [name, [...(base[name] ?? [])]]),
  ) as PreviewBaseRecords
  if (override) {
    working[override.collection] = replaceOverride(working[override.collection], override)
  }

  const baseIds = new Map<string, PlainDoc>(
    (base.articles ?? []).map((doc) => [text(doc.id), doc]),
  )

  // Settings
  const settingsDocs = working.siteSettings
  const settingsId = override?.collection === 'siteSettings' ? override.id : text(settingsDocs[0]?.id)
  const settingsDoc = settingsDocs.find((doc) => text(doc.id) === settingsId) ?? settingsDocs[0]
  const validSettings = settingsDoc
    ? validDocument('siteSettings', normalizeLegacyEditorialDocument('siteSettings', {
        ...settingsDoc, id: text(settingsDoc.id) || settingsId,
      }))
    : null
  let settings: SiteSettings
  if (validSettings) {
    try {
      settings = toSiteSettings([validSettings as never])
    } catch {
      settings = tolerantSettings(settingsDoc, text(settingsDoc?.id) || settingsId || 'settings')
    }
  } else {
    settings = tolerantSettings(settingsDoc, text(settingsDoc?.id) || settingsId || 'settings')
  }

  const overrideSectionId = override?.collection === 'siteSections'
    ? (text(override.data.sectionId) || text(override.data.slug)) as SectionId
    : null
  const sections = buildSectionModels(working.siteSections, overrideSectionId)

  // Technologies and groups
  const technologiesAll: Technology[] = sortByOrder(working.technologies.map((doc) => {
    const id = text(doc.id)
    const valid = validDocument('technologies', doc)
    return valid ? (valid as unknown as Technology) : tolerantTechnology(doc, id)
  }))
  const stackTechnologies: StackTechnology[] = technologiesAll.map((technology) => {
    const match = technology.customIcon ? null : resolvePreviewIconPath(technology.icon)
    return {
      ...technology,
      customIcon: technology.customIcon,
      resolvedIconPath: technology.customIcon ? null : match,
    }
  })
  const groups: StackGroup[] = sortByOrder(working.stackGroups.map((doc) => {
    const id = text(doc.id)
    const valid = validDocument('stackGroups', doc)
    return valid ? (valid as unknown as StackGroup) : tolerantGroup(doc, id)
  }))

  // Experience
  const experience: ExperienceEntry[] = sortByOrder(working.experience.map((doc) => {
    const id = text(doc.id)
    const valid = validDocument('experience', doc)
    if (valid) {
      try {
        return toExperience(valid as never, technologiesAll as never[])
      } catch { /* tolerant below */ }
    }
    return tolerantExperience(doc, id, technologiesAll)
  }))

  const education: EducationEntry[] = sortByOrder(working.education.map((doc) => {
    const id = text(doc.id)
    const valid = validDocument('education', doc)
    if (valid) {
      try {
        return toEducation(valid as never)
      } catch { /* tolerant below */ }
    }
    return tolerantEducation(doc, id)
  }))

  const certifications: CertificationEntry[] = sortByOrder(working.certifications.map((doc) => {
    const id = text(doc.id)
    const valid = validDocument('certifications', doc)
    if (valid) {
      try {
        return toCertification(valid as never)
      } catch { /* tolerant below */ }
    }
    return tolerantCertification(doc, id)
  }))

  // Projects
  const projects: Project[] = sortByOrder(working.projects.map((doc) => {
    const id = text(doc.id)
    const valid = validDocument('projects', doc)
    if (valid) {
      try {
        return toProject(valid as never, technologiesAll as never[])
      } catch { /* tolerant below */ }
    }
    return tolerantProject(doc, id, technologiesAll)
  }))

  // Articles: published articles stay as authored; the edited draft is
  // projected through the same publication-date rules before rendering.
  const articles: Article[] = []
  for (const doc of working.articles) {
    const id = text(doc.id)
    const isEdited = override?.collection === 'articles' && override.id === id
    const existing = baseIds.get(id) ?? null
    if (isEdited) {
      const published = prepareArticleForSave(
        { ...doc, status: 'published' },
        existing,
        new Date().toISOString(),
      )
      const parsedPublished = validDocument('articles', { ...published, id })
      if (parsedPublished && parsedPublished.status === 'published') {
        try {
          articles.push(toArticle(parsedPublished as never, settings.author))
          continue
        } catch { /* tolerant below */ }
      }
      articles.push(tolerantArticle(doc, id, existing, settings.author))
      continue
    }
    const valid = validDocument('articles', doc)
    if (!valid || valid.status !== 'published') continue
    if (text(valid.scheduledFor) && text(valid.scheduledFor) > new Date().toISOString().slice(0, 10)) continue
    try {
      articles.push(toArticle(valid as never, settings.author))
    } catch { /* skip invalid published document */ }
  }
  const sortedArticles = [...articles].sort((a, b) =>
    b.publishedAt.localeCompare(a.publishedAt) || a.order - b.order)

  // Reviews: only approved rows are public; the edited review is shown as it
  // will look once approved so moderators can judge the card.
  const reviewEntries: { id: string; doc: PlainDoc; testimonial: Testimonial }[] = []
  for (const doc of working.reviews) {
    const isEdited = override?.collection === 'reviews' && override.id === text(doc.id)
    if (!isEdited && doc.approved !== true) continue
    const candidate = isEdited ? { ...doc, approved: true } : doc
    const valid = validDocument('reviews', candidate)
    if (valid) {
      try {
        const testimonial = toPublicTestimonial(valid as unknown as ReviewDocument)
        reviewEntries.push({ id: text(doc.id), doc: valid, testimonial })
        continue
      } catch { /* tolerant below */ }
    }
    if (isEdited) {
      reviewEntries.push({ id: text(doc.id), doc, testimonial: tolerantTestimonial(doc) })
    }
  }
  const sortedReviews = sortReviewDocuments(
    reviewEntries.map((entry) => ({
      id: entry.id,
      order: typeof entry.doc.order === 'number' ? entry.doc.order : undefined,
      createdAt: timestampIso(entry.doc.createdAt, new Date(0).toISOString()),
    })),
  )
  const testimonialById = new Map(reviewEntries.map((entry) => [entry.id, entry.testimonial]))
  const reviews = sortedReviews.flatMap((entry) => {
    const testimonial = testimonialById.get(entry.id)
    return testimonial ? [testimonial] : []
  })

  const model: PreviewContentModel = {
    settings,
    sections,
    groups,
    technologies: technologiesAll,
    stackTechnologies,
    experience,
    projects,
    education,
    certifications,
    articles: sortedArticles,
    reviews,
  }
  return resolvePublicMedia(model, String(import.meta.env.PUBLIC_MEDIA_URL ?? ''))
}
