import type { CollectionName } from '@/data/schemas/registry'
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

export function todayIso(): string {
  return new Date().toISOString().slice(0, 10)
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
    id: '',
    order,
    status: 'draft',
    updatedAt: todayIso(),
    featured: false,
    cover: {
      src: '',
      alt: { es: '', en: '' },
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
    id: '',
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
    id: '',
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
    id: '',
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
    id: '',
    order,
    title: '',
    provider: '',
    issuedMonth: currentMonth(),
    href: '',
  }
}

function blankTechnology(order: number): Record<string, unknown> {
  return {
    id: '',
    name: '',
    tag: { es: '', en: '' },
    core: false,
    stackGroupId: null,
    order,
    type: 'concept',
  }
}

function blankStackGroup(order: number): Record<string, unknown> {
  return {
    id: '',
    order,
    name: { es: '', en: '' },
    description: { es: '', en: '' },
  }
}

export function blankRecord(collection: CollectionName, records: readonly AdminRecord[] = []): Record<string, unknown> {
  const order = nextOrder(records)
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
}

/**
 * Fill every required container an editor binds to. Optional fields stay
 * absent so the editor can offer an explicit “add” action.
 */
export function normalizeDraft(collection: CollectionName, source: Record<string, unknown>): Record<string, unknown> {
  const data = JSON.parse(JSON.stringify(source)) as Record<string, unknown>
  data.id = asString(data.id)
  switch (collection) {
    case 'articles': {
      if (data.status !== 'published' && data.status !== 'draft') data.status = 'draft'
      const cover = ensureRecord(data, 'cover')
      if (!isRecord(cover.alt)) cover.alt = {}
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
      const media = ensureRecord(data, 'media')
      if (media.type !== 'cover' && media.type !== 'logo' && media.type !== 'monogram') media.type = 'monogram'
      if (!Array.isArray(data.links)) data.links = []
      if (!Array.isArray(data.tech)) data.tech = []
      if (!Array.isArray(data.experienceIds)) data.experienceIds = []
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
      if (data.stackGroupId === undefined || data.stackGroupId === '') data.stackGroupId = null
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
        if (data.id === 'hero') {
          ensureRich(locale, 'statement')
          locale.primary ??= ''
          locale.secondary ??= ''
          if (!Array.isArray(locale.stats)) {
            locale.stats = [{ value: '', label: '' }, { value: '', label: '' }]
          }
          continue
        }
        if (data.id === 'about') {
          locale.title ??= ''
          locale.titleAccent ??= ''
          locale.recordLabel ??= ''
          if (!Array.isArray(locale.body) && Array.isArray(locale.paragraphs)) {
            locale.body = paragraphsToBlocks(locale.paragraphs.map(String))
          }
          delete locale.paragraphs
          ensureBlocks(locale, 'body')
          if (!Array.isArray(locale.facts)) locale.facts = [{ label: '', value: '' }]
          locale.rolesLabel ??= ''
          if (!Array.isArray(locale.roles)) {
            locale.roles = [{ title: '', description: emptyInline() }]
          } else {
            for (const role of locale.roles) ensureRich(role, 'description')
          }
          continue
        }
        locale.title ??= ''
        ensureRich(locale, 'lead')
        if (data.id === 'services') {
          locale.primaryLabel ??= ''
          locale.complementaryLabel ??= ''
          locale.ctaAction ??= ''
          if (!Array.isArray(locale.primary)) locale.primary = [{ title: '', description: emptyInline(), scope: [] }]
          if (!Array.isArray(locale.complementary)) locale.complementary = [{ title: '', description: emptyInline(), scope: [] }]
          for (const item of [
            ...(locale.primary as Record<string, any>[]),
            ...(locale.complementary as Record<string, any>[]),
          ]) ensureRich(item, 'description')
        }
        if (data.id === 'skills') {
          locale.areasLabel ??= ''
          locale.areasAction ??= ''
          locale.practicesLabel ??= ''
          locale.closeAction ??= ''
          if (!Array.isArray(locale.areas)) {
            locale.areas = Array.from({ length: 5 }, () => ({ label: '', detail: '', decision: '', what: emptyInline() }))
          }
          if (!Array.isArray(locale.practices)) {
            locale.practices = Array.from({ length: 3 }, () => ({ label: '', what: emptyInline() }))
          }
          for (const area of locale.areas as Record<string, any>[]) ensureRich(area, 'what')
          for (const practice of locale.practices as Record<string, any>[]) ensureRich(practice, 'what')
        }
        if (data.id === 'stack') {
          locale.technologiesLabel ??= ''
          locale.areasLabel ??= ''
          locale.coreLabel ??= ''
        }
        if (data.id === 'experience') {
          locale.cv ??= ''
          locale.reviewLabel ??= ''
          locale.reviewsLabel ??= ''
          locale.projectLabel ??= ''
          locale.projectsLabel ??= ''
        }
        if (data.id === 'projects') {
          const more = ensureRecord(locale, 'more')
          more.eyebrow ??= ''
          more.title ??= ''
          ensureRich(more, 'lead')
          const index = ensureRecord(locale, 'index')
          index.eyebrow ??= ''
          index.title ??= ''
          ensureRich(index, 'lead')
          const meta = ensureRecord(index, 'meta')
          meta.title ??= ''
          meta.description ??= ''
        }
        if (data.id === 'blog') {
          const index = ensureRecord(locale, 'index')
          index.eyebrow ??= ''
          index.title ??= ''
          ensureRich(index, 'lead')
          const meta = ensureRecord(index, 'meta')
          meta.title ??= ''
          meta.description ??= ''
        }
        if (data.id === 'contact') {
          locale.question ??= ''
          ensureRich(locale, 'paragraph')
          if (!Array.isArray(locale.badges)) locale.badges = ['']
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
      return sectionLabel(data.id)
    case 'reviews': {
      const author = asRecord(data.author)
      return asString(author.name) || 'Reseña sin autor'
    }
  }
}

export function slugCandidates(collection: CollectionName, data: Record<string, unknown>): string {
  const fallback = String(data.id ?? '')
  switch (collection) {
    case 'articles': {
      const translations = asRecord(data.translations)
      const es = asRecord(translations.es)
      return slugify(asString(es.title)) || fallback
    }
    case 'projects': {
      const title = asRecord(data.title)
      return slugify(asString(title.es)) || fallback
    }
    case 'experience':
      return slugify(`${asString(data.org)} ${asString(data.role)}`) || fallback
    case 'education': {
      const title = asRecord(data.title)
      return slugify(asString(title.es)) || fallback
    }
    case 'certifications':
      return slugify(`${asString(data.title)} ${asString(data.provider)}`) || fallback
    case 'technologies':
      return slugify(asString(data.name)) || fallback
    case 'stackGroups': {
      const name = asRecord(data.name)
      return slugify(asString(name.es)) || fallback
    }
    default:
      return fallback
  }
}
