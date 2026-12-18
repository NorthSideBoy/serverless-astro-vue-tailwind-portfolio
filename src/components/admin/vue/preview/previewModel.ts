import type { CollectionName } from '@/data/schemas/registry'
import { collectionSchemas } from '@/data/schemas/registry'
import { normalizeLegacyEditorialDocument } from '@/data/schemas/legacy'
import { sectionCopySchemas, sectionIds, type SectionId, type SiteSections } from '@/data/schemas/siteSection'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import type { StackGroup } from '@/data/schemas/stackGroup'
import type { StackTechnology, Technology } from '@/data/schemas/technology'
import type { ExperienceEntry } from '@/data/schemas/experience'
import type { EducationEntry } from '@/data/schemas/education'
import type { CertificationEntry } from '@/data/schemas/certification'
import type { Project, ProjectMedia } from '@/data/schemas/project'
import type { Article, ArticleBlock, ArticleTranslation } from '@/data/schemas/article'
import type { ReviewDocument } from '@/data/schemas/review'
import type { Testimonial } from '@/data/testimonials'
import { articleBlockSchema } from '@/data/schemas/article'
import { initialsFromName, sortReviewDocuments } from '@/data/reviews'
import {
  certificationDate,
  educationPeriod,
  experiencePeriod,
  projectPeriod,
} from '@/data/dateLabels'
import {
  toArticle,
  toCertification,
  toEducation,
  toExperience,
  toProject,
  toPublicTestimonial,
  toSiteSettings,
} from '@/data/mappers'
import { isImageFit } from '@/data/imageFit'
import { isImageFocus, isImageZoom } from '@/data/imageFocus'
import { resolvePublicMedia, type PublicContentModel } from '@/data/publicContent'
import { prepareArticleForSave } from '@/lib/admin/articleDates'
import { resolvePreviewIconPath } from './previewTechIcons'
import { publicSections } from '@/data/sections/presentation'
import { sectionInlineNodeSchema, sectionProseBlockSchema } from '@/data/schemas/sectionProse'

type Row = { id: string; data: Record<string, unknown> }
type PlainDoc = Record<string, unknown>

export type PreviewBaseRecords = Record<CollectionName, PlainDoc[]>
export type PreviewOverride = {
  collection: CollectionName
  id: string
  data: Record<string, unknown>
}
export type PreviewContentModel = PublicContentModel & {
  stackTechnologies: StackTechnology[]
}

const previewCollections: CollectionName[] = [
  'siteSettings',
  'siteSections',
  'stackGroups',
  'technologies',
  'experience',
  'projects',
  'education',
  'certifications',
  'articles',
  'reviews',
]

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function text(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

function plainValue(value: unknown): unknown {
  if (value instanceof Date) return value.toISOString()
  if (Array.isArray(value)) return value.map(plainValue)
  if (value && typeof value === 'object') {
    const candidate = value as { toDate?: unknown; seconds?: unknown; nanoseconds?: unknown }
    if (typeof candidate.toDate === 'function') {
      return (candidate.toDate as () => Date)().toISOString()
    }
    if (typeof candidate.seconds === 'number' && typeof candidate.nanoseconds === 'number') {
      return new Date(candidate.seconds * 1000 + Math.floor(candidate.nanoseconds / 1_000_000)).toISOString()
    }
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, plainValue(item)]),
    )
  }
  return value
}

function plainRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? plainValue(value) as Record<string, unknown> : {}
}

function localized(value: unknown): { es: string; en: string } {
  const record = plainRecord(value)
  return { es: text(record.es), en: text(record.en) }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** Normalize the admin cache into structured-clone-friendly plain records. */
export function normalizePreviewRecords(records: Record<string, readonly Row[]>): PreviewBaseRecords {
  const result = Object.fromEntries(previewCollections.map((name) => [name, []])) as unknown as PreviewBaseRecords
  for (const name of previewCollections) {
    for (const row of records[name] ?? []) {
      const merged = plainValue({ ...row.data, id: text(row.data.id) || row.id }) as Record<string, unknown>
      result[name].push(normalizeLegacyEditorialDocument(name, merged))
    }
  }
  return result
}

function replaceOverride(rows: PlainDoc[], override: PreviewOverride): PlainDoc[] {
  const next = rows.filter((row) => text(row.id) !== override.id)
  const doc = { ...plainValue(override.data) as Record<string, unknown>, id: override.id }
  next.push(override.collection === 'siteSections' ? normalizeLegacyEditorialDocument('siteSections', doc) : doc)
  return next
}

function validDocument(name: CollectionName, doc: PlainDoc): PlainDoc | null {
  const parsed = collectionSchemas[name].element.safeParse(doc)
  return parsed.success ? parsed.data as PlainDoc : null
}

function fallbackMeta(id: string, doc: PlainDoc) {
  return {
    id,
    schemaVersion: 2 as const,
    createdAt: text(doc.createdAt) || new Date(0).toISOString(),
    updatedAt: text(doc.updatedAt) || new Date(0).toISOString(),
  }
}

function safeInline(raw: unknown) {
  return Array.isArray(raw) ? raw.filter(node => sectionInlineNodeSchema.safeParse(node).success) : []
}

function tolerantHeader(raw: unknown) {
  const copy = plainRecord(raw)
  return {
    eyebrow: text(copy.eyebrow),
    title: text(copy.title),
    lead: safeInline(copy.lead),
  }
}

function tolerantSectionCopy(sectionId: SectionId, raw: unknown): Record<string, unknown> {
  const copy = plainRecord(raw)
  switch (sectionId) {
    case 'hero':
      return {
        eyebrow: text(copy.eyebrow),
        statement: safeInline(copy.statement),
        stats: Array.isArray(copy.stats) ? copy.stats.filter(isRecord) : [],
      }
    case 'about':
      return {
        eyebrow: text(copy.eyebrow),
        title: text(copy.title),
        body: Array.isArray(copy.body) ? copy.body.filter(block => sectionProseBlockSchema.safeParse(block).success) : [],
        facts: Array.isArray(copy.facts) ? copy.facts.filter(isRecord) : [],
        roles: safeRows(copy.roles, 'description'),
      }
    case 'services':
      return {
        ...tolerantHeader(copy),
        primaryLabel: text(copy.primaryLabel),
        complementaryLabel: text(copy.complementaryLabel),
        ctaAction: text(copy.ctaAction),
        primary: safeRows(copy.primary, 'description'),
        complementary: safeRows(copy.complementary, 'description'),
      }
    case 'skills':
      return {
        ...tolerantHeader(copy),
        areas: safeRows(copy.areas, 'what'),
        practices: safeRows(copy.practices, 'what'),
      }
    case 'projects': {
      const more = plainRecord(copy.more)
      const index = plainRecord(copy.index)
      const meta = plainRecord(index.meta)
      return {
        ...tolerantHeader(copy),
        more: {
          eyebrow: text(more.eyebrow),
          title: text(more.title),
          lead: safeInline(more.lead),
        },
        index: {
          eyebrow: text(index.eyebrow),
          title: text(index.title),
          lead: safeInline(index.lead),
          meta: { title: text(meta.title), description: text(meta.description) },
        },
      }
    }
    case 'blog': {
      const index = plainRecord(copy.index)
      const meta = plainRecord(index.meta)
      return {
        ...tolerantHeader(copy),
        index: {
          eyebrow: text(index.eyebrow),
          title: text(index.title),
          lead: safeInline(index.lead),
          meta: { title: text(meta.title), description: text(meta.description) },
        },
      }
    }
    case 'contact':
      return {
        ...tolerantHeader(copy),
        question: text(copy.question),
        paragraph: safeInline(copy.paragraph),
        badges: strings(copy.badges),
      }
    default:
      return tolerantHeader(copy)
  }
}

function safeRows(raw: unknown, key: string) {
  return Array.isArray(raw) ? raw.filter(isRecord).map(row => ({
    ...row, [key]: safeInline(row[key]), scope: strings(row.scope),
  })) : []
}

function draftCopy(id: SectionId, raw: unknown) {
  const copy = plainRecord(raw)
  return {
    ...copy, ...tolerantSectionCopy(id, raw),
    hidden: strings(copy.hidden),
    closing: safeInline(copy.closing),
    cvFile: sectionCopySchemas.experience.shape.cvFile.safeParse(copy.cvFile).data,
  }
}

function tolerantSettings(doc: PlainDoc | undefined, id: string): SiteSettings {
  const source = doc ?? {}
  const identity = plainRecord(source.identity)
  const contact = plainRecord(source.contact)
  const location = plainRecord(source.location)
  const author = plainRecord(source.author)
  const footer = plainRecord(source.footer)
  const seo = plainRecord(source.seo)
  return {
    ...fallbackMeta(id, source),
    identity: {
      personName: text(identity.personName),
      alternateName: text(identity.alternateName),
      role: text(identity.role),
      jobTitle: text(identity.jobTitle),
      availability: localized(identity.availability),
      since: text(identity.since),
      languages: localized(identity.languages),
    },
    contact: {
      email: text(contact.email),
      phone: text(contact.phone),
      whatsapp: text(contact.whatsapp),
      socials: Array.isArray(contact.socials)
        ? contact.socials.filter(isRecord).map((item) => ({ label: text(item.label), href: text(item.href) }))
        : [],
    },
    location: {
      label: localized(location.label),
      short: text(location.short),
      locality: text(location.locality),
      country: text(location.country),
      timezone: text(location.timezone),
    },
    author: { name: text(author.name), initials: text(author.initials), note: localized(author.note) },
    footer: {
      tagline: localized(footer.tagline),
      meta: text(footer.meta),
      copyright: localized(footer.copyright),
    },
    seo: {
      title: localized(seo.title),
      description: localized(seo.description),
      ogImageAlt: localized(seo.ogImageAlt),
    },
  } as SiteSettings
}

function tolerantGroup(doc: PlainDoc, id: string): StackGroup {
  return {
    ...fallbackMeta(id, doc),
    order: numberOr(doc.order, 0),
    name: localized(doc.name),
    description: localized(doc.description),
  } as StackGroup
}

function tolerantTechnology(doc: PlainDoc, id: string): Technology {
  const stackGroupId = text(doc.stackGroupId)
  const hover = plainRecord(doc.hoverColor)
  const hoverColor = /^#[0-9a-fA-F]{6}$/.test(text(hover.dark)) && /^#[0-9a-fA-F]{6}$/.test(text(hover.light))
    ? { dark: text(hover.dark), light: text(hover.light) }
    : undefined
  return {
    ...fallbackMeta(id, doc),
    name: text(doc.name),
    tag: localized(doc.tag),
    ...(text(doc.href) ? { href: text(doc.href) } : {}),
    ...(text(doc.icon) ? { icon: text(doc.icon) } : {}),
    ...(text(doc.customIcon) ? { customIcon: text(doc.customIcon) } : {}),
    ...(hoverColor ? { hoverColor } : {}),
    ...(doc.core === true ? { core: true } : {}),
    ...(stackGroupId ? { stackGroupId } : {}),
    order: numberOr(doc.order, 0),
    type: doc.type === 'concept' ? 'concept' : 'technology',
  } as Technology
}

const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/

function techNames(rawTech: unknown, technologies: readonly Technology[]): string[] {
  if (!Array.isArray(rawTech)) return []
  const byId = new Map(technologies.map((technology) => [technology.id, technology.name]))
  return rawTech.flatMap((item) => {
    const reference = plainRecord(item)
    const id = text(reference.id)
    if (!id) return []
    const name = text(reference.label) || byId.get(id) || ''
    return name ? [name] : []
  })
}

function tolerantExperience(doc: PlainDoc, id: string, technologies: readonly Technology[]): ExperienceEntry {
  const start = text(doc.startMonth)
  const rawEnd = doc.endMonth === null || doc.endMonth === undefined ? null : text(doc.endMonth)
  const end = rawEnd && monthPattern.test(rawEnd) ? rawEnd : null
  const valid = monthPattern.test(start)
  const bullets = plainRecord(doc.bullets)
  return {
    ...fallbackMeta(id, doc),
    order: numberOr(doc.order, 0),
    org: text(doc.org),
    role: text(doc.role),
    location: localized(doc.location),
    summary: localized(doc.summary),
    bullets: { es: strings(bullets.es), en: strings(bullets.en) },
    tech: techNames(doc.tech, technologies),
    startMonth: valid ? start : '2020-01',
    endMonth: end,
    period: valid ? experiencePeriod(start, end) : { es: '', en: '' },
  } as ExperienceEntry
}

function tolerantEducation(doc: PlainDoc, id: string): EducationEntry {
  const start = typeof doc.startYear === 'number' ? Math.trunc(doc.startYear) : 1970
  const end = typeof doc.endYear === 'number' ? Math.trunc(doc.endYear) : null
  return {
    ...fallbackMeta(id, doc),
    order: numberOr(doc.order, 0),
    title: localized(doc.title),
    institution: text(doc.institution),
    ...(text(doc.institutionHref) ? { institutionHref: text(doc.institutionHref) } : {}),
    location: localized(doc.location),
    description: localized(doc.description),
    startYear: start,
    endYear: end,
    period: educationPeriod(start, end),
  } as EducationEntry
}

function tolerantCertification(doc: PlainDoc, id: string): CertificationEntry {
  const issued = text(doc.issuedMonth)
  return {
    ...fallbackMeta(id, doc),
    credentialId: text(doc.credentialId),
    order: numberOr(doc.order, 0),
    title: text(doc.title),
    provider: text(doc.provider),
    issuedMonth: monthPattern.test(issued) ? issued : '1970-01',
    href: text(doc.href),
    date: monthPattern.test(issued) ? certificationDate(issued) : { es: '', en: '' },
  } as CertificationEntry
}

function tolerantMedia(raw: unknown): ProjectMedia {
  const media = plainRecord(raw)
  if (media.type === 'cover') {
    const light = text(media.light)
    const dark = text(media.dark)
    const width = numberOr(media.width, 0)
    const height = numberOr(media.height, 0)
    if (light && dark && width > 0 && height > 0) {
      return {
        type: 'cover',
        dark,
        light,
        alt: localized(media.alt),
        width,
        height,
        ...(isImageFit(media.fit) ? { fit: media.fit } : {}),
        ...(isImageFocus(media.focus) ? { focus: media.focus } : {}),
        ...(isImageZoom(media.zoom) ? { zoom: media.zoom } : {}),
        ...(isImageFocus(media.darkFocus) ? { darkFocus: media.darkFocus } : {}),
        ...(isImageZoom(media.darkZoom) ? { darkZoom: media.darkZoom } : {}),
      }
    }
  }
  if (media.type === 'logo') {
    const src = text(media.src)
    const width = numberOr(media.width, 0)
    const height = numberOr(media.height, 0)
    if (src && width > 0 && height > 0) {
      return {
        type: 'logo',
        src,
        width,
        height,
        ...(isImageFit(media.fit) ? { fit: media.fit } : {}),
        ...(isImageFocus(media.focus) ? { focus: media.focus } : {}),
        ...(isImageZoom(media.zoom) ? { zoom: media.zoom } : {}),
      }
    }
  }
  // Never disguise an incomplete cover or logo as a real monogram.
  return { type: 'monogram', label: media.type === 'monogram' ? text(media.label) : '' }
}

function tolerantProject(doc: PlainDoc, id: string, technologies: readonly Technology[]): Project {
  const start = text(doc.startMonth)
  const rawEnd = doc.endMonth === null || doc.endMonth === undefined ? null : text(doc.endMonth)
  const validStart = monthPattern.test(start)
  const validEnd = rawEnd && monthPattern.test(rawEnd) ? rawEnd : null
  const title = localized(doc.title)
  const summary = localized(doc.summary)
  const description = localized(doc.description)
  const context = localized(doc.context)
  const role = localized(doc.role)
  const links = Array.isArray(doc.links)
    ? doc.links.filter(isRecord).flatMap((link) => {
        const href = text(link.href)
        if (!href) return []
        const label = localized(link.label)
        return [{ href, label: { es: label.es || href, en: label.en || label.es || href } }]
      })
    : []
  const repos = Array.isArray(doc.repos)
    ? doc.repos.filter(isRecord).flatMap((repo) => {
        const href = text(repo.href)
        return href ? [{ name: text(repo.name) || href, href }] : []
      })
    : []
  const platforms = strings(doc.platforms)
  return {
    ...fallbackMeta(id, doc),
    order: numberOr(doc.order, 0),
    title,
    summary,
    ...(description.es || description.en ? { description } : {}),
    collaboration: doc.collaboration === true,
    featured: doc.featured === true,
    visibility: doc.visibility === 'private' ? 'private' : 'public',
    context,
    experienceIds: strings(doc.experienceIds),
    ...(role.es || role.en ? { role } : {}),
    ...(validStart ? { startMonth: start, endMonth: validEnd, period: projectPeriod(start, validEnd) } : {}),
    ...(platforms.length ? { platforms } : {}),
    tech: techNames(doc.tech, technologies),
    media: tolerantMedia(doc.media),
    links,
    ...(text(doc.code) ? { code: text(doc.code) } : {}),
    ...(repos.length ? { repos } : {}),
    ...(text(doc.meta) ? { meta: text(doc.meta) } : {}),
  } as Project
}

function validBlocks(raw: unknown): ArticleBlock[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((block) => {
    const parsed = articleBlockSchema.safeParse(block)
    return parsed.success ? [parsed.data] : []
  })
}

function tolerantTranslation(raw: unknown): ArticleTranslation {
  const copy = plainRecord(raw)
  return {
    title: text(copy.title),
    excerpt: text(copy.excerpt),
    category: text(copy.category),
    blocks: validBlocks(copy.blocks),
  } as ArticleTranslation
}

function tolerantArticle(doc: PlainDoc, id: string, existing: PlainDoc | null, author: SiteSettings['author']): Article {
  const published = prepareArticleForSave({ ...doc, status: 'published' }, existing, new Date().toISOString())
  const rawTranslations = plainRecord(published.translations)
  const translations: Article['translations'] = {}
  if (rawTranslations.es !== undefined) translations.es = tolerantTranslation(rawTranslations.es)
  if (rawTranslations.en !== undefined) translations.en = tolerantTranslation(rawTranslations.en)
  if (!translations.es && !translations.en) translations.es = tolerantTranslation({})
  const rawCover = plainRecord(published.cover)
  const coverAlt = plainRecord(rawCover.alt)
  const width = typeof rawCover.width === 'number' && rawCover.width > 0 ? rawCover.width : undefined
  const height = typeof rawCover.height === 'number' && rawCover.height > 0 ? rawCover.height : undefined
  const alt = { ...(text(coverAlt.es) ? { es: text(coverAlt.es) } : {}), ...(text(coverAlt.en) ? { en: text(coverAlt.en) } : {}) }
  return {
    ...fallbackMeta(id, published),
    slug: text(published.slug),
    order: numberOr(published.order, 0),
    status: 'published',
    publishedAt: text(published.publishedAt) || new Date().toISOString().slice(0, 10),
    contentUpdatedAt: text(published.contentUpdatedAt) || new Date().toISOString().slice(0, 10),
    cover: {
      src: text(rawCover.src),
      ...(text(rawCover.darkSrc) ? { darkSrc: text(rawCover.darkSrc) } : {}),
      alt,
      ...(width && height ? { width, height } : {}),
      ...(typeof rawCover.aspect === 'string' ? { aspect: rawCover.aspect } : {}),
      ...(isImageFit(rawCover.fit) ? { fit: rawCover.fit } : {}),
      ...(isImageFocus(rawCover.focus) ? { focus: rawCover.focus } : {}),
      ...(isImageZoom(rawCover.zoom) ? { zoom: rawCover.zoom } : {}),
      ...(isImageFocus(rawCover.darkFocus) ? { darkFocus: rawCover.darkFocus } : {}),
      ...(isImageZoom(rawCover.darkZoom) ? { darkZoom: rawCover.darkZoom } : {}),
    },
    ...(published.featured === true ? { featured: true } : {}),
    ...(text(published.scheduledFor) ? { scheduledFor: text(published.scheduledFor) } : {}),
    ...(isRecord(published.seo) ? { seo: published.seo } : {}),
    translations,
    author,
  } as unknown as Article
}

function timestampIso(value: unknown, fallback: string): string {
  if (typeof value === 'string') {
    const date = new Date(value)
    return Number.isNaN(date.getTime()) ? fallback : date.toISOString()
  }
  const candidate = value as { toDate?: () => Date } | undefined
  if (candidate && typeof candidate.toDate === 'function') {
    const date = candidate.toDate()
    return Number.isNaN(date.getTime()) ? fallback : date.toISOString()
  }
  return fallback
}

function tolerantTestimonial(doc: PlainDoc, id: string): Testimonial {
  const author = plainRecord(doc.author)
  const provider = author.provider === 'Microsoft' || author.provider === 'GitHub'
    ? author.provider
    : 'Google'
  const name = text(author.name)
  const photo = doc.source === 'editorial'
    ? (text(author.photo) || text(author.photoUrl) || null)
    : text(author.photoUrl) || null
  const focus = isImageFocus(author.photoFocus) ? author.photoFocus : undefined
  const zoom = isImageZoom(author.photoZoom) ? author.photoZoom : undefined
  return {
    anchorId: text(doc.anchorId) || `review-${id.slice(0, 32)}`,
    locale: doc.locale === 'en' ? 'en' : 'es',
    author: {
      provider,
      name,
      email: text(author.email),
      photo,
      ...(doc.source === 'editorial' && focus ? { photoFocus: focus } : {}),
      ...(doc.source === 'editorial' && zoom !== undefined ? { photoZoom: zoom } : {}),
      initials: initialsFromName(name),
      roles: strings(author.roles),
    },
    quote: text(doc.quote),
    experienceIds: strings(doc.experienceIds),
    projectIds: strings(doc.projectIds),
    createdAt: timestampIso(doc.createdAt, new Date(0).toISOString()),
  }
}

function buildSectionModels(docs: PlainDoc[], overrideSection: SectionId | null): SiteSections {
  const sections = {} as Record<SectionId, SiteSections[SectionId]>
  for (const id of sectionIds) {
    let doc = docs.find((row) => text(row.sectionId) === id)
    if (!doc && overrideSection === id) doc = docs[docs.length - 1]
    if (!doc) {
      sections[id] = {
        es: tolerantSectionCopy(id, {}),
        en: tolerantSectionCopy(id, {}),
      } as SiteSections[SectionId]
      continue
    }
    const valid = validDocument('siteSections', doc)
    if (valid) {
      sections[id] = clone((valid as unknown as { copy: SiteSections[SectionId] }).copy)
    } else {
      const copy = plainRecord(doc.copy)
      sections[id] = {
        es: draftCopy(id, copy.es),
        en: draftCopy(id, copy.en),
      } as SiteSections[SectionId]
    }
  }
  return publicSections(sections as SiteSections)
}

function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order)
}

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
    ? validDocument('siteSettings', { ...settingsDoc, id: text(settingsDoc.id) || settingsId })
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
      reviewEntries.push({ id: text(doc.id), doc, testimonial: tolerantTestimonial(doc, text(doc.id)) })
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
