import type { CollectionName } from '@/data/schemas/registry'
import { newDocumentId } from '@/data/schemas/primitives'
import { normalizeLegacyEditorialDocument } from '@/data/schemas/legacy'
import type { AdminRecord } from '@/lib/admin/validation'
import { asNumber, asRecord, asString, ensureLocalized, ensureRecord, isRecord } from './shared'
import { sectionLabel } from './collections'
import { paragraphsToBlocks, type SectionInlineNode, type SectionProseBlock } from '@/data/schemas/sectionProse'

function emptyInline(): SectionInlineNode[] {
  return [{ type: 'text', text: '' }]
}

function emptyBody(): SectionProseBlock[] {
  return [{ type: 'paragraph', segments: emptyInline() }]
}

function ensureRich(record: Record<string, any>, key: string) {
  if (!Array.isArray(record[key])) record[key] = emptyInline()
}

function ensureBlocks(record: Record<string, any>, key: string) {
  if (!Array.isArray(record[key])) record[key] = emptyBody()
}

export function currentMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

export function slugify(value: string): string {
  const normalized = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120)
    .replace(/-+$/g, '')
  return normalized
}

export function nextOrder(records: readonly AdminRecord[]): number {
  const values = records
    .map((row) => asNumber(asRecord(row.data).order))
    .filter((value): value is number => value !== null)
  return values.length ? Math.max(...values) + 1 : 0
}

function blankArticle(order: number): Record<string, unknown> {
  return {
    order,
    status: 'draft',
    featured: false,
    cover: {
      src: '',
      alt: {},
      aspect: '16/10',
    },
    translations: {
      es: {
        title: '',
        excerpt: '',
        category: '',
        blocks: [],
      },
    },
  }
}

function blankProject(order: number): Record<string, unknown> {
  return {
    order,
    title: { es: '', en: '' },
    summary: { es: '', en: '' },
    context: { es: '', en: '' },
    collaboration: false,
    featured: false,
    visibility: 'public',
    experienceIds: [],
    tech: [],
    media: { type: 'monogram', label: '' },
    links: [],
  }
}

function blankExperience(order: number): Record<string, unknown> {
  return {
    order,
    org: '',
    role: '',
    location: { es: '', en: '' },
    summary: { es: '', en: '' },
    bullets: { es: [''], en: [''] },
    tech: [],
    startMonth: currentMonth(),
    endMonth: null,
  }
}

function blankEducation(order: number): Record<string, unknown> {
  return {
    order,
    title: { es: '', en: '' },
    institution: '',
    location: { es: '', en: '' },
    description: { es: '', en: '' },
    startYear: new Date().getFullYear(),
    endYear: null,
  }
}

function blankCertification(order: number): Record<string, unknown> {
  return {
    order,
    title: '',
    provider: '',
    issuedMonth: currentMonth(),
    href: '',
  }
}

function blankTechnology(order: number): Record<string, unknown> {
  return {
    name: '',
    tag: { es: '', en: '' },
    core: false,
    order,
    type: 'concept',
  }
}

function blankStackGroup(order: number): Record<string, unknown> {
  return {
    order,
    name: { es: '', en: '' },
    description: { es: '', en: '' },
  }
}

export function blankRecord(collection: CollectionName, records: readonly AdminRecord[] = []): Record<string, unknown> {
  const order = nextOrder(records)
  const record = (() => {
    switch (collection) {
      case 'articles':
        return blankArticle(order)
      case 'projects':
        return blankProject(order)
      case 'experience':
        return blankExperience(order)
      case 'education':
        return blankEducation(order)
      case 'certifications':
        return blankCertification(order)
      case 'technologies':
        return blankTechnology(order)
      case 'stackGroups':
        return blankStackGroup(order)
      case 'siteSections':
      case 'siteSettings':
      case 'reviews':
        return {}
    }
  })()

  if (collection === 'siteSections' || collection === 'siteSettings' || collection === 'reviews') return record

  const now = new Date().toISOString()
  return {
    ...record,
    id: newDocumentId(),
    ...(collection === 'articles' ? { slug: '' } : {}),
    schemaVersion: 2,
    createdAt: now,
    updatedAt: now,
  }
}

/**
 * Fill every required container an editor binds to. Optional fields stay
 * absent so the editor can offer an explicit “add” action.
 */
export function normalizeDraft(collection: CollectionName, source: Record<string, unknown>): Record<string, unknown> {
  const data = { ...normalizeLegacyEditorialDocument(collection, JSON.parse(JSON.stringify(source)) as Record<string, unknown>) }
  // Firestore Lite serializes Timestamp as { type, seconds, nanoseconds }.
  // Editable drafts (and localStorage/JSON snapshots) must contain plain ISO dates.
  for (const field of ['createdAt', 'updatedAt'] as const) {
    const value = data[field]
    if (!isRecord(value) || !Number.isInteger(value.seconds) ||
      !Number.isInteger(value.nanoseconds) || (value.nanoseconds as number) < 0 ||
      (value.nanoseconds as number) >= 1_000_000_000) continue
    const date = new Date((value.seconds as number) * 1000 + Math.floor((value.nanoseconds as number) / 1_000_000))
    if (!Number.isNaN(date.getTime())) data[field] = date.toISOString()
  }
  data.id = asString(data.id)
  if (collection === 'articles') data.slug = asString(data.slug)
  data.schemaVersion = 2
  switch (collection) {
    case 'articles': {
      if (data.status !== 'published' && data.status !== 'draft') data.status = 'draft'
      if (data.scheduledFor === '' || data.scheduledFor === null) delete data.scheduledFor
      const cover = ensureRecord(data, 'cover')
      if (cover.aspect === '' || cover.aspect === null) delete cover.aspect
      if (!isRecord(cover.alt)) cover.alt = {}
      const coverAlt = cover.alt as Record<string, unknown>
      for (const lang of ['es', 'en'] as const) {
        if (typeof coverAlt[lang] === 'string' && !(coverAlt[lang] as string).trim()) delete coverAlt[lang]
      }
      if (isRecord(data.seo)) {
        for (const key of ['title', 'description'] as const) {
          const value = data.seo[key]
          if (!isRecord(value)) continue
          for (const lang of ['es', 'en'] as const) {
            if (typeof value[lang] === 'string' && !value[lang].trim()) delete value[lang]
          }
        }
      }
      const translations = ensureRecord(data, 'translations')
      for (const lang of ['es', 'en'] as const) {
        if (!isRecord(translations[lang])) continue
        const translation = translations[lang] as Record<string, unknown>
        translation.title ??= ''
        translation.excerpt ??= ''
        translation.category ??= ''
        if (!Array.isArray(translation.blocks)) translation.blocks = []
      }
      break
    }
    case 'projects': {
      ensureLocalized(data, 'title')
      ensureLocalized(data, 'summary')
      ensureLocalized(data, 'context')
      if (typeof data.collaboration !== 'boolean') data.collaboration = false
      if (typeof data.featured !== 'boolean') data.featured = false
      if (data.visibility !== 'public' && data.visibility !== 'private') data.visibility = 'public'
      if (data.visibility === 'private') delete data.repos
      const media = ensureRecord(data, 'media')
      if (media.type !== 'cover' && media.type !== 'logo' && media.type !== 'monogram') media.type = 'monogram'
      const mediaKeys: Record<string, readonly string[]> = {
        cover: ['type', 'dark', 'light', 'alt', 'width', 'height', 'fit', 'focus', 'zoom', 'darkFocus', 'darkZoom'],
        logo: ['type', 'src', 'width', 'height', 'fit', 'focus', 'zoom'],
        monogram: ['type', 'label'],
      }
      for (const key of Object.keys(media)) {
        if (!mediaKeys[media.type as string]?.includes(key)) delete media[key]
      }
      if (media.type === 'cover') {
        ensureLocalized(media, 'alt')
      }
      if (!Array.isArray(data.links)) data.links = []
      if (!Array.isArray(data.tech)) data.tech = []
      if (!Array.isArray(data.experienceIds)) data.experienceIds = []
      if (data.startMonth !== undefined || data.endMonth !== undefined) {
        if (data.startMonth === undefined) data.startMonth = ''
        if (data.endMonth === undefined || data.endMonth === '') data.endMonth = null
      }
      break
    }
    case 'experience': {
      ensureLocalized(data, 'location')
      ensureLocalized(data, 'summary')
      const bullets = ensureRecord(data, 'bullets')
      if (!Array.isArray(bullets.es)) bullets.es = ['']
      if (!Array.isArray(bullets.en)) bullets.en = ['']
      if (!Array.isArray(data.tech)) data.tech = []
      if (data.endMonth === undefined || data.endMonth === '') data.endMonth = null
      break
    }
    case 'education': {
      ensureLocalized(data, 'title')
      ensureLocalized(data, 'location')
      ensureLocalized(data, 'description')
      if (data.endYear === undefined || data.endYear === '') data.endYear = null
      break
    }
    case 'technologies': {
      ensureLocalized(data, 'tag')
      if (data.stackGroupId === undefined || data.stackGroupId === '' || data.stackGroupId === null) delete data.stackGroupId
      break
    }
    case 'stackGroups': {
      ensureLocalized(data, 'name')
      ensureLocalized(data, 'description')
      break
    }
    case 'siteSettings': {
      const identity = ensureRecord(data, 'identity')
      identity.personName ??= ''
      identity.alternateName ??= ''
      identity.role ??= ''
      identity.jobTitle ??= ''
      ensureLocalized(identity, 'availability')
      const contact = ensureRecord(data, 'contact')
      contact.email ??= ''
      contact.phone ??= ''
      contact.whatsapp ??= ''
      if (!Array.isArray(contact.socials)) contact.socials = []
      const location = ensureRecord(data, 'location')
      ensureLocalized(location, 'label')
      location.short ??= ''
      location.locality ??= ''
      location.country ??= ''
      location.timezone ??= ''
      const author = ensureRecord(data, 'author')
      author.name ??= ''
      author.initials ??= ''
      ensureLocalized(author, 'note')
      const footer = ensureRecord(data, 'footer')
      ensureLocalized(footer, 'tagline')
      footer.meta ??= ''
      ensureLocalized(footer, 'copyright')
      const seo = ensureRecord(data, 'seo')
      ensureLocalized(seo, 'title')
      ensureLocalized(seo, 'description')
      ensureLocalized(seo, 'ogImageAlt')
      break
    }
    case 'siteSections': {
      const copy = ensureRecord(data, 'copy')
      for (const lang of ['es', 'en'] as const) {
        const locale = ensureRecord(copy, lang)
        locale.eyebrow ??= ''
        if (data.sectionId === 'hero') {
          ensureRich(locale, 'statement')
          if (!Array.isArray(locale.stats)) {
            locale.stats = []
          }
          continue
        }
        if (data.sectionId === 'about') {
          locale.title ??= ''
          if (!Array.isArray(locale.body) && Array.isArray(locale.paragraphs)) {
            locale.body = paragraphsToBlocks(locale.paragraphs.map(String))
          }
          delete locale.paragraphs
          ensureBlocks(locale, 'body')
          if (!Array.isArray(locale.facts)) locale.facts = []
          if (!Array.isArray(locale.roles)) {
            locale.roles = []
          } else {
            for (const role of locale.roles) ensureRich(role, 'description')
          }
          continue
        }
        locale.title ??= ''
        if (!Array.isArray(locale.lead)) locale.lead = []
        if (data.sectionId === 'services') {
          locale.primaryLabel ??= ''
          locale.complementaryLabel ??= ''
          locale.ctaAction ??= ''
          if (!Array.isArray(locale.primary)) locale.primary = [{ title: '', description: emptyInline(), scope: [] }]
          if (!Array.isArray(locale.complementary)) locale.complementary = []
          for (const item of [
            ...(locale.primary as Record<string, any>[]),
            ...(locale.complementary as Record<string, any>[]),
          ]) {
            ensureRich(item, 'description')
            item.scope ??= []
          }
        }
        if (data.sectionId === 'skills') {
          if (!Array.isArray(locale.areas)) {
            locale.areas = Array.from({ length: 5 }, () => ({ label: '', detail: '', decision: '', what: emptyInline() }))
          }
          if (!Array.isArray(locale.practices)) {
            locale.practices = []
          }
          for (const area of locale.areas as Record<string, any>[]) ensureRich(area, 'what')
          for (const practice of locale.practices as Record<string, any>[]) ensureRich(practice, 'what')
        }
        if (data.sectionId === 'ai') {
          locale.methodTitle ??= ''
          locale.toolsTitle ??= ''
          locale.integrationsTitle ??= ''
          locale.contactAction ??= ''
          if (!Array.isArray(locale.integrationsLead)) locale.integrationsLead = []
          if (!Array.isArray(locale.method)) locale.method = []
          if (!Array.isArray(locale.tools)) locale.tools = []
          if (!Array.isArray(locale.integrations)) locale.integrations = []
          for (const item of locale.method as Record<string, any>[]) ensureRich(item, 'description')
          for (const item of locale.tools as Record<string, any>[]) {
            if (!Array.isArray(item.items)) item.items = []
          }
          for (const item of locale.integrations as Record<string, any>[]) ensureRich(item, 'description')
        }
        if (data.sectionId === 'projects') {
          const more = ensureRecord(locale, 'more')
          more.eyebrow ??= ''
          more.title ??= ''
          if (!Array.isArray(more.lead)) more.lead = []
          const index = ensureRecord(locale, 'index')
          index.eyebrow ??= ''
          index.title ??= ''
          if (!Array.isArray(index.lead)) index.lead = []
          const meta = ensureRecord(index, 'meta')
          meta.title ??= ''
          meta.description ??= ''
        }
        if (data.sectionId === 'blog') {
          const index = ensureRecord(locale, 'index')
          index.eyebrow ??= ''
          index.title ??= ''
          if (!Array.isArray(index.lead)) index.lead = []
          const meta = ensureRecord(index, 'meta')
          meta.title ??= ''
          meta.description ??= ''
        }
        if (data.sectionId === 'contact') {
          locale.question ??= ''
          if (!Array.isArray(locale.paragraph)) locale.paragraph = []
          if (!Array.isArray(locale.badges)) locale.badges = []
        }
      }
      break
    }
    case 'certifications':
    case 'reviews':
      break
  }
  return data
}

export function recordHeading(collection: CollectionName, data: Record<string, unknown>): string {
  switch (collection) {
    case 'articles': {
      const translations = asRecord(data.translations)
      const es = asRecord(translations.es)
      const en = asRecord(translations.en)
      return asString(es.title) || asString(en.title) || 'Artículo sin título'
    }
    case 'projects': {
      const title = asRecord(data.title)
      return asString(title.es) || asString(title.en) || 'Proyecto sin título'
    }
    case 'experience':
      return asString(data.org) || 'Experiencia sin organización'
    case 'education': {
      const title = asRecord(data.title)
      return asString(title.es) || asString(title.en) || 'Formación sin título'
    }
    case 'certifications':
      return asString(data.title) || 'Certificación sin título'
    case 'technologies':
      return asString(data.name) || 'Tecnología sin nombre'
    case 'stackGroups': {
      const name = asRecord(data.name)
      return asString(name.es) || asString(name.en) || 'Grupo sin nombre'
    }
    case 'siteSettings':
      return 'Identidad y contacto'
    case 'siteSections':
      return sectionLabel(data.sectionId)
    case 'reviews': {
      const author = asRecord(data.author)
      return asString(author.name) || 'Reseña sin autor'
    }
  }
}
