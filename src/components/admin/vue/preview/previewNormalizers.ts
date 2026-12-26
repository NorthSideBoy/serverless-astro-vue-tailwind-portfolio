import type { CollectionName } from '@/data/schemas/registry'
import { collectionSchemas } from '@/data/schemas/registry'
import { sectionCopySchemas, sectionIds, type SectionId, type SiteSections } from '@/data/schemas/siteSection'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import type { StackGroup } from '@/data/schemas/stackGroup'
import type { StackTechnology, Technology } from '@/data/schemas/technology'
import type { ExperienceEntry } from '@/data/schemas/experience'
import type { EducationEntry } from '@/data/schemas/education'
import type { CertificationEntry } from '@/data/schemas/certification'
import type { Project, ProjectMedia } from '@/data/schemas/project'
import type { Article, ArticleBlock, ArticleTranslation } from '@/data/schemas/article'
import type { Testimonial } from '@/data/testimonials'
import type { PublicContentModel } from '@/data/publicContent'
import { articleBlockSchema } from '@/data/schemas/article'
import { initialsFromName } from '@/data/reviews'
import {
  certificationDate,
  educationPeriod,
  experiencePeriod,
  projectPeriod,
} from '@/data/dateLabels'
import { isImageFit } from '@/data/imageFit'
import { isImageFocus, isImageZoom } from '@/data/imageFocus'
import { prepareArticleForSave } from '@/lib/admin/articleDates'
import { asNumber, asString, clonePlain, isRecord } from '@/components/admin/lib/shared'
import { publicSections } from '@/data/sections/presentation'
import { sectionInlineNodeSchema, sectionProseBlockSchema } from '@/data/schemas/sectionProse'

type Row = { id: string; data: Record<string, unknown> }
export type PlainDoc = Record<string, unknown>

export type PreviewBaseRecords = Record<CollectionName, PlainDoc[]>
export type PreviewOverride = {
  collection: CollectionName
  id: string
  data: Record<string, unknown>
}
export type PreviewContentModel = PublicContentModel & {
  stackTechnologies: StackTechnology[]
}

export const previewCollections: CollectionName[] = [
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

export const text = asString

export function numberOr(value: unknown, fallback: number): number {
  return asNumber(value) ?? fallback
}

export function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : []
}

export function plainValue(value: unknown): unknown {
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

export function plainRecord(value: unknown): Record<string, unknown> {
  return isRecord(value) ? plainValue(value) as Record<string, unknown> : {}
}

export function localized(value: unknown): { es: string; en: string } {
  const record = plainRecord(value)
  return { es: text(record.es), en: text(record.en) }
}

const clone = clonePlain

/** Normalize the admin cache into structured-clone-friendly plain records. */
export function normalizePreviewRecords(records: Record<string, readonly Row[]>): PreviewBaseRecords {
  const result = Object.fromEntries(previewCollections.map((name) => [name, []])) as unknown as PreviewBaseRecords
  for (const name of previewCollections) {
    for (const row of records[name] ?? []) {
      result[name].push(plainValue({ ...row.data, id: text(row.data.id) || row.id }) as PlainDoc)
    }
  }
  return result
}

export function replaceOverride(rows: PlainDoc[], override: PreviewOverride): PlainDoc[] {
  const next = rows.filter((row) => text(row.id) !== override.id)
  const doc = { ...plainValue(override.data) as Record<string, unknown>, id: override.id }
  next.push(doc)
  return next
}

export function validDocument(name: CollectionName, doc: PlainDoc): PlainDoc | null {
  const parsed = collectionSchemas[name].element.safeParse(doc)
  return parsed.success ? parsed.data as PlainDoc : null
}

export function fallbackMeta(id: string, doc: PlainDoc) {
  return {
    id,
    schemaVersion: 2 as const,
    createdAt: text(doc.createdAt) || new Date(0).toISOString(),
    updatedAt: text(doc.updatedAt) || new Date(0).toISOString(),
  }
}

export function safeInline(raw: unknown) {
  return Array.isArray(raw) ? raw.filter(node => sectionInlineNodeSchema.safeParse(node).success) : []
}

export function tolerantHeader(raw: unknown) {
  const copy = plainRecord(raw)
  return {
    eyebrow: text(copy.eyebrow),
    title: text(copy.title),
    lead: safeInline(copy.lead),
  }
}

export function tolerantSectionCopy(sectionId: SectionId, raw: unknown): Record<string, unknown> {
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
    case 'ai':
      return {
        ...tolerantHeader(copy),
        methodTitle: text(copy.methodTitle),
        method: Array.isArray(copy.method) ? copy.method.filter(isRecord)
          .map(row => ({
            title: text(row.title),
            description: safeInline(row.description),
            tech: Array.isArray(row.tech) ? row.tech.filter(isRecord).flatMap(reference => {
              const id = text(reference.id)
              if (!id) return []
              const label = text(reference.label)
              return [{ id, ...(label ? { label } : {}) }]
            }) : [],
          })) : [],
        integrationsTitle: text(copy.integrationsTitle),
        integrationsLead: safeInline(copy.integrationsLead),
        integrations: Array.isArray(copy.integrations) ? copy.integrations.filter(isRecord)
          .map(row => ({ title: text(row.title), description: safeInline(row.description) })) : [],
        contactAction: text(copy.contactAction),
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
    case 'reviews': {
      const index = plainRecord(copy.index)
      const meta = plainRecord(index.meta)
      return {
        ...tolerantHeader(copy),
        inviteTitle: text(copy.inviteTitle),
        inviteBody: text(copy.inviteBody),
        inviteAction: text(copy.inviteAction),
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

export function safeRows(raw: unknown, key: string) {
  return Array.isArray(raw) ? raw.filter(isRecord).map(row => ({
    ...row, [key]: safeInline(row[key]), scope: strings(row.scope),
  })) : []
}

export function draftCopy(id: SectionId, raw: unknown) {
  const copy = plainRecord(raw)
  return {
    ...copy, ...tolerantSectionCopy(id, raw),
    hidden: strings(copy.hidden),
    closing: safeInline(copy.closing),
    cvFile: sectionCopySchemas.experience.shape.cvFile.safeParse(copy.cvFile).data,
  }
}

export function tolerantSettings(doc: PlainDoc | undefined, id: string): SiteSettings {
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
      role: typeof identity.role === 'string'
        ? { es: identity.role, en: identity.role }
        : localized(identity.role),
      jobTitle: text(identity.jobTitle),
      availability: localized(identity.availability),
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

export function tolerantGroup(doc: PlainDoc, id: string): StackGroup {
  return {
    ...fallbackMeta(id, doc),
    order: numberOr(doc.order, 0),
    name: localized(doc.name),
    description: localized(doc.description),
  } as StackGroup
}

export function tolerantTechnology(doc: PlainDoc, id: string): Technology {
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

function techReferences(rawTech: unknown, technologies: readonly Technology[]) {
  if (!Array.isArray(rawTech)) return []
  const byId = new Map(technologies.map((technology) => [technology.id, technology.name]))
  return rawTech.flatMap((item) => {
    const reference = plainRecord(item)
    const id = text(reference.id)
    if (!id) return []
    const name = text(reference.label) || byId.get(id) || ''
    return name ? [{ id, label: name }] : []
  })
}

export function tolerantExperience(doc: PlainDoc, id: string, technologies: readonly Technology[]): ExperienceEntry {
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
    tech: techReferences(doc.tech, technologies),
    startMonth: valid ? start : '',
    endMonth: end,
    period: valid ? experiencePeriod(start, end) : { es: '', en: '' },
  } as ExperienceEntry
}

export function tolerantEducation(doc: PlainDoc, id: string): EducationEntry {
  const validStart = typeof doc.startYear === 'number' && Number.isFinite(doc.startYear) && doc.startYear > 0
  const start = validStart ? Math.trunc(doc.startYear as number) : 0
  const end = typeof doc.endYear === 'number' && Number.isFinite(doc.endYear) ? Math.trunc(doc.endYear) : null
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
    period: validStart ? educationPeriod(start, end) : { es: '', en: '' },
  } as EducationEntry
}

export function tolerantCertification(doc: PlainDoc, id: string): CertificationEntry {
  const issued = text(doc.issuedMonth)
  return {
    ...fallbackMeta(id, doc),
    credentialId: text(doc.credentialId),
    order: numberOr(doc.order, 0),
    title: text(doc.title),
    provider: text(doc.provider),
    issuedMonth: monthPattern.test(issued) ? issued : '',
    href: text(doc.href),
    date: monthPattern.test(issued) ? certificationDate(issued) : { es: '', en: '' },
  } as CertificationEntry
}

export function tolerantMedia(raw: unknown): ProjectMedia {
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

export function tolerantProject(doc: PlainDoc, id: string, technologies: readonly Technology[]): Project {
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
    tech: techReferences(doc.tech, technologies),
    media: tolerantMedia(doc.media),
    links,
    ...(text(doc.code) ? { code: text(doc.code) } : {}),
    ...(repos.length ? { repos } : {}),
    ...(text(doc.meta) ? { meta: text(doc.meta) } : {}),
  } as Project
}

export function validBlocks(raw: unknown): ArticleBlock[] {
  if (!Array.isArray(raw)) return []
  return raw.flatMap((block) => {
    const parsed = articleBlockSchema.safeParse(block)
    return parsed.success ? [parsed.data] : []
  })
}

export function tolerantTranslation(raw: unknown): ArticleTranslation {
  const copy = plainRecord(raw)
  return {
    title: text(copy.title),
    excerpt: text(copy.excerpt),
    category: text(copy.category),
    blocks: validBlocks(copy.blocks),
  } as ArticleTranslation
}

export function tolerantArticle(doc: PlainDoc, id: string, existing: PlainDoc | null, author: SiteSettings['author']): Article {
  const published = prepareArticleForSave(doc, existing, new Date().toISOString())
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
    publishedAt: text(published.publishedAt),
    contentUpdatedAt: text(published.contentUpdatedAt),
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

export function timestampIso(value: unknown, fallback: string): string {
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

export function tolerantTestimonial(doc: PlainDoc): Testimonial {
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
    anchorId: text(doc.anchorId),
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
    rating: typeof doc.rating === 'number'
      && Number.isInteger(doc.rating)
      && doc.rating >= 1
      && doc.rating <= 5
      ? doc.rating
      : 0,
    quote: text(doc.quote),
    experienceIds: strings(doc.experienceIds),
    projectIds: strings(doc.projectIds),
    createdAt: timestampIso(doc.createdAt, new Date(0).toISOString()),
  }
}

export function buildSectionModels(docs: PlainDoc[], overrideSection: SectionId | null): SiteSections {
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

export function sortByOrder<T extends { order: number }>(items: T[]): T[] {
  return [...items].sort((a, b) => a.order - b.order)
}

