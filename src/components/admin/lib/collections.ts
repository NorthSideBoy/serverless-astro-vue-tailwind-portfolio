import type { IconName } from '@/components/ui/icon-names'
import { collectionSchemas, type CollectionName } from '@/data/schemas/registry'
import { sectionDefinition } from '@/data/sections/definitions'
import { experienceAnchor, projectAnchor } from '@/data/anchors'
import { homePath, blogPath, projectsPath } from '@/data/paths'
import { sectionCopySchemas } from '@/data/schemas/siteSection'
import { normalizeLegacyEditorialDocument } from '@/data/schemas/legacy'
import type { AdminRecord } from '@/lib/admin/validation'
import { asBoolean, asNumber, asRecord, asString, asStringArray, localized, normalizeSearch } from './shared'
import { formatDate, formatMonth, monthRangeLabel, projectRangeLabel, truncate, yearRangeLabel } from './format'

export type ModuleKey = CollectionName | 'inicio' | 'forms' | 'almacenamiento' | 'metricas'

export function sectionText(value: unknown): string {
  if (Array.isArray(value)) return value.map(sectionText).join('')
  if (typeof value === 'string') return value
  const node = asRecord(value)
  if (node.type === 'break') return ' '
  return asString(node.text) || (Array.isArray(node.children) ? sectionText(node.children) : '')
}

export type CollectionConfig = {
  key: CollectionName
  label: string
  singular: string
  icon: IconName
  group: 'content' | 'taxonomy' | 'page'
  canCreate: boolean
  canDelete: boolean
  order: number
  searchHint: string
  description: string
}

export const collectionConfigs: Record<CollectionName, CollectionConfig> = {
  articles: {
    key: 'articles',
    label: 'Artículos',
    singular: 'Artículo',
    icon: 'file-text',
    group: 'content',
    canCreate: true,
    canDelete: true,
    order: 1,
    searchHint: 'Título, slug o categoría',
    description: 'Artículos del blog en español e inglés.',
  },
  projects: {
    key: 'projects',
    label: 'Proyectos',
    singular: 'Proyecto',
    icon: 'layers',
    group: 'content',
    canCreate: true,
    canDelete: true,
    order: 2,
    searchHint: 'Título, contexto o tecnología',
    description: 'Proyectos con contexto, medios, enlaces, repositorios y código.',
  },
  experience: {
    key: 'experience',
    label: 'Experiencia',
    singular: 'Experiencia',
    icon: 'terminal',
    group: 'content',
    canCreate: true,
    canDelete: true,
    order: 3,
    searchHint: 'Organización, rol o tecnología',
    description: 'Puestos y trayectoria que se muestran en la página de inicio.',
  },
  education: {
    key: 'education',
    label: 'Educación',
    singular: 'Formación',
    icon: 'file-text',
    group: 'content',
    canCreate: true,
    canDelete: true,
    order: 4,
    searchHint: 'Título o institución',
    description: 'Títulos y formación que se muestran en la página de inicio.',
  },
  certifications: {
    key: 'certifications',
    label: 'Certificaciones',
    singular: 'Certificación',
    icon: 'shield-check',
    group: 'content',
    canCreate: true,
    canDelete: true,
    order: 5,
    searchHint: 'Título, proveedor o identificador',
    description: 'Credenciales y certificaciones con enlace de verificación.',
  },
  technologies: {
    key: 'technologies',
    label: 'Tecnologías',
    singular: 'Tecnología',
    icon: 'database',
    group: 'taxonomy',
    canCreate: true,
    canDelete: true,
    order: 6,
    searchHint: 'Nombre, id o grupo',
    description: 'Tecnologías y conceptos que se muestran en el stack, los proyectos, las experiencias y la sección de IA.',
  },
  stackGroups: {
    key: 'stackGroups',
    label: 'Grupos del stack',
    singular: 'Grupo',
    icon: 'layers',
    group: 'taxonomy',
    canCreate: true,
    canDelete: true,
    order: 7,
    searchHint: 'Nombre o descripción',
    description: 'Grupos que organizan las tecnologías del stack.',
  },
  siteSettings: {
    key: 'siteSettings',
    label: 'Ajustes',
    singular: 'Ajustes',
    icon: 'user',
    group: 'page',
    canCreate: false,
    canDelete: false,
    order: 8,
    searchHint: 'Nombre, correo o red',
    description: 'Identidad, contacto, pie de página y SEO del sitio.',
  },
  siteSections: {
    key: 'siteSections',
    label: 'Secciones',
    singular: 'Sección',
    icon: 'layout-dashboard',
    group: 'page',
    canCreate: false,
    canDelete: false,
    order: 9,
    searchHint: 'Sección o texto',
    description: 'Textos de las secciones de la página de inicio, en orden público.',
  },
  reviews: {
    key: 'reviews',
    label: 'Reseñas',
    singular: 'Reseña',
    icon: 'star',
    group: 'content',
    canCreate: false,
    canDelete: false,
    order: 10,
    searchHint: 'Autor, testimonio o relación',
    description: 'Reseñas de visitantes y editoriales pendientes de moderación.',
  },
}

export type NavEntry = {
  key: ModuleKey
  label: string
  icon: IconName
  count?: 'reviewsPending' | 'messagesUnread' | 'articlesDraft'
}

export type NavGroup = { title: string; entries: NavEntry[] }

export const navPrimary: NavEntry = { key: 'inicio', label: 'Tablero', icon: 'layout-dashboard' }

/** Primary entries sit together above the grouped modules in the drawer. */
export const navPrimaryEntries: NavEntry[] = [
  navPrimary,
  { key: 'metricas', label: 'Métricas', icon: 'chart-column' },
]

export const navGroups: NavGroup[] = [
  {
    title: 'Bandeja',
    entries: [
      { key: 'reviews', label: 'Reseñas', icon: 'star', count: 'reviewsPending' },
      { key: 'forms', label: 'Mensajes', icon: 'inbox', count: 'messagesUnread' },
    ],
  },
  {
    title: 'Contenido',
    entries: [
      { key: 'articles', label: 'Artículos', icon: 'file-text', count: 'articlesDraft' },
      { key: 'projects', label: 'Proyectos', icon: 'layers' },
      { key: 'experience', label: 'Experiencia', icon: 'terminal' },
      { key: 'education', label: 'Educación', icon: 'file-text' },
      { key: 'certifications', label: 'Certificaciones', icon: 'shield-check' },
    ],
  },
  {
    title: 'Stack',
    entries: [
      { key: 'technologies', label: 'Tecnologías', icon: 'database' },
      { key: 'stackGroups', label: 'Grupos del stack', icon: 'layers' },
    ],
  },
  {
    title: 'Página',
    entries: [
      { key: 'siteSections', label: 'Inicio', icon: 'layout-dashboard' },
      { key: 'siteSettings', label: 'Ajustes', icon: 'user' },
    ],
  },
  {
    title: 'Sistema',
    entries: [
      { key: 'almacenamiento', label: 'Almacenamiento', icon: 'hard-drive' },
    ],
  },
]

export const moduleLabels: Record<ModuleKey, string> = {
  inicio: 'Tablero',
  reviews: 'Reseñas',
  forms: 'Mensajes',
  articles: 'Artículos',
  projects: 'Proyectos',
  experience: 'Experiencia',
  education: 'Educación',
  certifications: 'Certificaciones',
  technologies: 'Tecnologías',
  stackGroups: 'Grupos del stack',
  siteSections: 'Inicio',
  siteSettings: 'Ajustes',
  almacenamiento: 'Almacenamiento',
  metricas: 'Métricas',
}

export function isCollectionModule(key: string): key is Exclude<CollectionName, 'reviews'> {
  return key !== 'reviews' && key in collectionConfigs
}

/**
 * Collections whose editors expose localized fields. Certifications and
 * reviews stay single-language; the article editor uses the same switch for
 * its translations.
 */
export const bilingualCollections = [
  'articles', 'projects', 'experience', 'education', 'siteSections',
  'siteSettings', 'stackGroups', 'technologies',
] as const satisfies readonly CollectionName[]

export function collectionUsesBilingualFields(collection: CollectionName): boolean {
  return (bilingualCollections as readonly CollectionName[]).includes(collection)
}

export function adminModuleHref(module: ModuleKey): string {
  return module === 'inicio' ? '/admin/' : `/admin/?modulo=${encodeURIComponent(module)}`
}

export function adminRecordHref(module: ModuleKey, id: string): string {
  return `${adminModuleHref(module)}${module === 'inicio' ? '?' : '&'}id=${encodeURIComponent(id)}`
}

export function sectionLabel(id: unknown): string {
  const key = asString(id)
  return sectionDefinition(key)?.label ?? (key || 'Sección')
}

export type RecordSummary = {
  label: string
  secondary: string
  meta: string
  status: { label: string; tone: 'live' | 'pending' | 'draft' | 'muted' | 'danger' | 'info' }
  search: string
}

function articleTranslation(data: Record<string, unknown>, lang: 'es' | 'en'): Record<string, unknown> {
  const translations = asRecord(data.translations)
  return asRecord(translations[lang])
}

function positionLabel(value: unknown): string {
  const order = asNumber(value)
  if (order === null || !Number.isInteger(order) || order < 0) return 'Sin posición'
  return `Posición ${order + 1}`
}

export function recordSummary(collection: CollectionName, row: AdminRecord, groupName?: (id: string) => string): RecordSummary {
  const data = asRecord(row.data)
  let label = ''
  let secondary = ''
  let meta = ''
  let status: RecordSummary['status'] = { label: 'Guardado', tone: 'muted' }

  switch (collection) {
    case 'articles': {
      const es = articleTranslation(data, 'es')
      const en = articleTranslation(data, 'en')
      label = asString(es.title) || asString(en.title) || String(data.slug ?? 'Sin título')
      secondary = asString(es.category) || asString(en.category) || String(data.slug ?? '')
      const scheduled = data.status === 'published'
        && typeof data.scheduledFor === 'string'
        && data.scheduledFor > new Date().toISOString().slice(0, 10)
      meta = scheduled
        ? `Programado · ${formatDate(data.scheduledFor)}`
        : formatDate(data.contentUpdatedAt)
      const isPublished = data.status === 'published'
      status = scheduled
        ? { label: 'Programado', tone: 'pending' }
        : isPublished
          ? { label: 'Publicado', tone: 'live' }
          : { label: 'Borrador', tone: 'draft' }
      break
    }
    case 'projects': {
      const title = localized(data.title)
      label = title.es || title.en || 'Proyecto'
      const context = localized(data.context)
      secondary = context.es || context.en
      const tech = Array.isArray(data.tech) ? data.tech.length : 0
      const period = projectRangeLabel(data.startMonth, data.endMonth)
      meta = [period, `${tech} ${tech === 1 ? 'tecnología' : 'tecnologías'}`, positionLabel(data.order)]
        .filter(Boolean)
        .join(' · ')
      status = data.visibility === 'private'
        ? { label: 'Privado', tone: 'muted' }
        : { label: 'Público', tone: 'live' }
      if (asBoolean(data.featured)) meta = `Destacado · ${meta}`
      break
    }
    case 'experience': {
      label = asString(data.org) || 'Experiencia'
      secondary = [asString(data.role), localized(data.location).es].filter(Boolean).join(' · ')
      meta = monthRangeLabel(data.startMonth, data.endMonth)
      break
    }
    case 'education': {
      const title = localized(data.title)
      label = title.es || title.en || 'Formación'
      secondary = asString(data.institution)
      meta = yearRangeLabel(data.startYear, data.endYear)
      status = data.endYear === null
        ? { label: 'En curso', tone: 'pending' }
        : { label: 'Completada', tone: 'muted' }
      break
    }
    case 'certifications': {
      label = asString(data.title) || 'Certificación'
      secondary = asString(data.provider)
      meta = formatMonth(data.issuedMonth)
      status = { label: 'Credencial', tone: 'info' }
      break
    }
    case 'technologies': {
      label = asString(data.name) || 'Tecnología'
      const group = asString(data.stackGroupId)
      secondary = group ? `grupo ${groupName?.(group) || 'no disponible'}` : 'sin grupo'
      meta = asBoolean(data.core) ? 'Core · ' : ''
      meta += data.type === 'concept' ? 'Concepto' : 'Tecnología'
      status = group
        ? { label: 'En stack', tone: 'live' }
        : { label: 'Fuera del stack', tone: 'muted' }
      break
    }
    case 'stackGroups': {
      const name = localized(data.name)
      label = name.es || name.en || 'Grupo'
      secondary = name.en !== name.es ? name.en : ''
      meta = positionLabel(data.order)
      status = { label: 'Grupo', tone: 'info' }
      break
    }
    case 'siteSettings': {
      const identity = asRecord(data.identity)
      const contact = asRecord(data.contact)
      label = 'Identidad y contacto'
      secondary = [asString(identity.personName), asString(contact.email)].filter(Boolean).join(' · ')
      const valid = collectionSchemas.siteSettings.element.safeParse(
        normalizeLegacyEditorialDocument('siteSettings', data),
      ).success
      status = valid
        ? { label: 'Global', tone: 'info' }
        : { label: 'Incompleta', tone: 'danger' }
      meta = 'Header · footer · SEO'
      break
    }
    case 'siteSections': {
      const section = normalizeLegacyEditorialDocument('siteSections', data)
      label = sectionLabel(section.sectionId)
      const copy = asRecord(section.copy)
      const es = asRecord(copy.es)
      const en = asRecord(copy.en)
      const id = sectionDefinition(section.sectionId)?.id
      const schema = id && sectionCopySchemas[id]
      secondary = asString(es.title) || sectionText(es.statement) || asString(en.title) || sectionText(en.statement)
      meta = `${schema?.safeParse(es).success ? 'ES' : '—'} / ${schema?.safeParse(en).success ? 'EN' : '—'}`
      const valid = collectionSchemas.siteSections.element.safeParse(section).success
      status = valid
        ? { label: 'Fija', tone: 'muted' }
        : { label: 'Incompleta', tone: 'danger' }
      break
    }
    case 'reviews': {
      const author = asRecord(data.author)
      label = asString(author.name) || String(data.anchorId ?? 'Reseña')
      secondary = asString(author.email)
      meta = `${formatDate(data.createdAt)} · ${data.locale === 'en' ? 'EN' : 'ES'}`
      status = data.approved === true
        ? { label: 'Aprobada', tone: 'live' }
        : { label: 'Pendiente', tone: 'pending' }
      break
    }
  }

  return {
    label,
    secondary: truncate(secondary, 80),
    meta,
    status,
    search: normalizeSearch(JSON.stringify(data)),
  }
}

export function currentPublicPath(collection: CollectionName, row: AdminRecord, locale: 'es' | 'en' = 'es', surface = 'home'): string | null {
  const data = asRecord(row.data)
  switch (collection) {
    case 'articles': {
      if (data.status !== 'published') return null
      if (typeof data.scheduledFor === 'string' && data.scheduledFor > new Date().toISOString().slice(0, 10)) return null
      const translations = asRecord(data.translations)
      const slug = String(data.slug ?? '')
      return translations.es ? `/blog/${slug}/` : `/en/blog/${slug}/`
    }
    case 'projects':
      return data.visibility === 'private' ? null : `/proyectos/#${projectAnchor(row.id)}`
    case 'siteSettings':
      return null
    case 'siteSections': {
      const section = sectionDefinition(data.sectionId ?? data.slug)
      if (surface !== 'home' && section?.id === 'projects') return projectsPath(locale)
      if (surface !== 'home' && section?.id === 'blog') return blogPath(locale)
      return section?.anchor ? `${homePath(locale)}#${section.anchor}` : null
    }
    case 'experience':
      return `/#${experienceAnchor(row.id)}`
    case 'education':
      return '/#education'
    case 'certifications':
      return '/#certifications'
    case 'technologies':
      return data.type === 'technology' && data.stackGroupId ? '/#stack' : null
    case 'stackGroups':
      return '/#stack'
    case 'reviews':
      return '/resenas/'
  }
}

export function filtersFor(collection: CollectionName): { key: string; label: string; options: { value: string; label: string }[] }[] {
  switch (collection) {
    case 'articles':
      return [
        { key: 'status', label: 'Estado', options: [{ value: 'all', label: 'Todos' }, { value: 'published', label: 'Publicados' }, { value: 'draft', label: 'Borradores' }] },
        { key: 'locale', label: 'Idioma', options: [{ value: 'all', label: 'Todos' }, { value: 'both', label: 'ES + EN' }, { value: 'missing', label: 'Traducción incompleta' }] },
      ]
    case 'projects':
      return [
        { key: 'visibility', label: 'Visibilidad', options: [{ value: 'all', label: 'Todos' }, { value: 'public', label: 'Públicos' }, { value: 'private', label: 'Privados' }] },
        { key: 'featured', label: 'Destacado', options: [{ value: 'all', label: 'Todos' }, { value: 'yes', label: 'Destacados' }, { value: 'no', label: 'No destacados' }] },
      ]
    case 'technologies':
      return [
        { key: 'type', label: 'Tipo', options: [{ value: 'all', label: 'Todos' }, { value: 'technology', label: 'Tecnologías' }, { value: 'concept', label: 'Conceptos' }] },
        { key: 'stack', label: 'Stack', options: [{ value: 'all', label: 'Todos' }, { value: 'yes', label: 'En stack' }, { value: 'no', label: 'Fuera del stack' }] },
      ]
    default:
      return []
  }
}

export function matchesFilters(_collection: CollectionName, data: Record<string, unknown>, values: Record<string, string>): boolean {
  for (const [key, value] of Object.entries(values)) {
    if (!value || value === 'all') continue
    if (key === 'status' && data.status !== value) return false
    if (key === 'visibility' && data.visibility !== value) return false
    if (key === 'featured' && asBoolean(data.featured) !== (value === 'yes')) return false
    if (key === 'type' && data.type !== value) return false
    if (key === 'stack' && Boolean(data.stackGroupId) !== (value === 'yes')) return false
    if (key === 'locale') {
      const translations = asRecord(data.translations)
      const count = ['es', 'en'].filter((lang) => Boolean(translations[lang])).length
      if (value === 'both' && count !== 2) return false
      if (value === 'missing' && count === 2) return false
    }
  }
  return true
}

export function recordStatusChips(collection: CollectionName, row: AdminRecord): string[] {
  const data = asRecord(row.data)
  const chips: string[] = []
  if (collection === 'articles') {
    const translations = asRecord(data.translations)
    for (const lang of ['es', 'en']) if (translations[lang]) chips.push(lang.toUpperCase())
    if (asBoolean(data.featured)) chips.push('Destacado')
  }
  if (collection === 'projects') {
    if (asBoolean(data.collaboration)) chips.push('Colaboración')
    if (Array.isArray(data.links) && data.links.length) chips.push(data.links.length === 1 ? '1 enlace' : `${data.links.length} enlaces`)
  }
  if (collection === 'technologies') {
    if (asBoolean(data.core)) chips.push('Principal')
  }
  if (collection === 'experience') {
    const tech = Array.isArray(data.tech) ? data.tech.length : 0
    if (tech) chips.push(tech === 1 ? '1 tecnología' : `${tech} tecnologías`)
    const count = asStringArray(asRecord(data.bullets).es).length
    if (count) chips.push(count === 1 ? '1 logro' : `${count} logros`)
  }
  return chips
}
