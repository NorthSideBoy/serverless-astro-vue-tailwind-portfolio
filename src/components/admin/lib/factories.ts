import type { CollectionName } from '@/data/schemas/registry'
import type { AdminRecord } from '@/lib/admin/validation'
import { asNumber, asRecord, asString, ensureLocalized, ensureRecord, isRecord } from './shared'
import { sectionLabel } from './collections'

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
    authorId: '',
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
    highlight: false,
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

function blankAuthor(): Record<string, unknown> {
  return {
    id: '',
    name: '',
    initials: '',
    note: { es: '', en: '' },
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
    case 'authors':
      return blankAuthor()
    case 'siteSections':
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
    case 'authors': {
      ensureLocalized(data, 'note')
      break
    }
    case 'siteSections': {
      const copy = ensureRecord(data, 'copy')
      for (const lang of ['es', 'en'] as const) {
        const locale = ensureRecord(copy, lang)
        locale.eyebrow ??= ''
        locale.title ??= ''
        locale.lead ??= ''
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
    case 'authors':
      return asString(data.name) || 'Autor sin nombre'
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
    case 'authors':
      return slugify(asString(data.name)) || fallback
    default:
      return fallback
  }
}
