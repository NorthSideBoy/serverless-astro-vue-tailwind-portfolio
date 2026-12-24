import type { AdminCollection, AdminRecord } from '@/lib/admin/validation'
import type { CollectionName } from '@/data/schemas/registry'
import { normalizeLegacyEditorialDocument } from '@/data/schemas/legacy'
import { orderedSectionIds, sectionDefinition } from '@/data/sections/definitions'
import { sectionCopySchemas, type SectionId } from '@/data/schemas/siteSection'
import type { ModuleKey } from './collections'
import { asRecord, asString } from './shared'

export type SiteMapTone = 'live' | 'pending' | 'draft' | 'muted' | 'danger' | 'info'

export type SiteMapAction = {
  label: string
  module: ModuleKey
  id?: string | null
}

export type SiteMapRow = {
  id: string
  seal: string
  label: string
  hint: string
  detail: string
  publicPath: string | null
  status: { label: string; tone: SiteMapTone }
  attention: boolean
  actions: SiteMapAction[]
}

export type SiteMapInvalid = { collection: CollectionName; id: string }

export type SiteMap = {
  chapters: SiteMapRow[]
  global: SiteMapRow
}

function sectionRows(records: Record<AdminCollection, AdminRecord[]>) {
  const rows = new Map<SectionId, AdminRecord>()
  for (const record of records.siteSections) {
    const data = normalizeLegacyEditorialDocument('siteSections', record.data)
    const id = sectionDefinition(data.sectionId)?.id
    if (!id) continue
    rows.set(id, { id: record.id, data })
  }
  return rows
}

function hasBothLocales(data: Record<string, unknown>): boolean {
  const copy = asRecord(data.copy)
  const id = sectionDefinition(data.sectionId)?.id
  return !!id && sectionCopySchemas[id].safeParse(copy.es).success && sectionCopySchemas[id].safeParse(copy.en).success
}

function sectionStatus(
  row: AdminRecord | undefined,
  invalidIds: ReadonlySet<string>,
): { status: SiteMapRow['status']; attention: boolean } {
  if (!row) return { status: { label: 'Sin inicializar', tone: 'danger' }, attention: true }
  if (invalidIds.has(`siteSections:${row.id}`)) {
    return { status: { label: 'Revisar', tone: 'danger' }, attention: true }
  }
  if (!hasBothLocales(row.data)) {
    return { status: { label: 'Falta traducción', tone: 'pending' }, attention: true }
  }
  return { status: { label: 'Completa', tone: 'live' }, attention: false }
}

export function buildSiteMap(
  records: Record<AdminCollection, AdminRecord[]>,
  invalid: readonly SiteMapInvalid[] = [],
): SiteMap {
  const sections = sectionRows(records)
  const invalidIds = new Set(invalid.map((entry) => `${entry.collection}:${entry.id}`))
  const invalidCollections = new Set(invalid.map((entry) => entry.collection))

  const chapters = orderedSectionIds.map<SiteMapRow>((id) => {
    const definition = sectionDefinition(id)!
    const row = sections.get(id)
    const data = row?.data ?? {}
    const base = sectionStatus(row, invalidIds)
    const texts: SiteMapAction | null = row
      ? { label: 'Editar textos', module: 'siteSections', id: row.id }
      : null
    const publicPath = `/#${definition.anchor}`
    const common = {
      id,
      seal: definition.seal,
      label: definition.label,
      hint: definition.hint,
      publicPath,
    }

    switch (id) {
      case 'hero': {
        const es = asRecord(asRecord(data.copy).es)
        const stats = Array.isArray(es.stats) ? es.stats.length : 0
        return {
          ...common,
          ...base,
          detail: `Portada y ${stats} cifras`,
          actions: texts ? [texts] : [],
        }
      }
      case 'about':
        return { ...common, ...base, detail: 'Biografía, ficha y roles', actions: texts ? [texts] : [] }
      case 'services': {
        const copy = asRecord(data.copy)
        const es = asRecord(copy.es)
        const primary = Array.isArray(es.primary) ? es.primary.length : 0
        const complementary = Array.isArray(es.complementary) ? es.complementary.length : 0
        return {
          ...common,
          ...base,
          detail: `${primary} principales · ${complementary} complementarios`,
          actions: texts ? [texts] : [],
        }
      }
      case 'skills': {
        const es = asRecord(asRecord(data.copy).es)
        const areas = Array.isArray(es.areas) ? es.areas.length : 0
        const practices = Array.isArray(es.practices) ? es.practices.length : 0
        return {
          ...common,
          ...base,
          detail: `${areas} áreas · ${practices} prácticas`,
          actions: texts ? [texts] : [],
        }
      }
      case 'stack': {
        const tech = records.technologies.length
        const groups = records.stackGroups.length
        const broken = invalidCollections.has('technologies') || invalidCollections.has('stackGroups')
        return {
          ...common,
          status: broken
            ? { label: 'Revisar', tone: 'danger' }
            : base.status,
          attention: base.attention || broken,
          detail: `${tech} tecnologías · ${groups} ${groups === 1 ? 'grupo' : 'grupos'}`,
          actions: [
            { label: 'Gestionar stack', module: 'technologies' },
            ...(texts ? [texts] : []),
          ],
        }
      }
      case 'ai': {
        const es = asRecord(asRecord(data.copy).es)
        const method = Array.isArray(es.method) ? es.method.length : 0
        const tools = Array.isArray(es.tools) ? es.tools.length : 0
        return {
          ...common,
          ...base,
          detail: `${method} bloques de método · ${tools} grupos de herramientas`,
          actions: texts ? [texts] : [],
        }
      }
      case 'experience': {
        const count = records.experience.length
        const broken = invalidCollections.has('experience')
        return {
          ...common,
          status: broken
            ? { label: 'Revisar', tone: 'danger' }
            : count ? base.status : { label: 'Sin contenido', tone: 'pending' },
          attention: base.attention || broken || count === 0,
          detail: `${count} ${count === 1 ? 'puesto' : 'puestos'}`,
          actions: [
            { label: 'Gestionar experiencia', module: 'experience' },
            ...(texts ? [texts] : []),
          ],
        }
      }
      case 'projects': {
        const publicCount = records.projects.filter((item) => asRecord(item.data).visibility !== 'private').length
        const privateCount = records.projects.length - publicCount
        const broken = invalidCollections.has('projects')
        return {
          ...common,
          status: broken
            ? { label: 'Revisar', tone: 'danger' }
            : publicCount ? base.status : { label: 'Sin públicos', tone: 'pending' },
          attention: base.attention || broken || publicCount === 0,
          detail: `${publicCount} ${publicCount === 1 ? 'público' : 'públicos'} · ${privateCount} ${privateCount === 1 ? 'privado' : 'privados'}`,
          actions: [
            { label: 'Gestionar proyectos', module: 'projects' },
            ...(texts ? [texts] : []),
          ],
        }
      }
      case 'education': {
        const count = records.education.length
        const broken = invalidCollections.has('education')
        return {
          ...common,
          status: broken
            ? { label: 'Revisar', tone: 'danger' }
            : count ? base.status : { label: 'Sin contenido', tone: 'pending' },
          attention: base.attention || broken || count === 0,
          detail: `${count} ${count === 1 ? 'formación' : 'formaciones'}`,
          actions: [
            { label: 'Gestionar educación', module: 'education' },
            ...(texts ? [texts] : []),
          ],
        }
      }
      case 'certifications': {
        const count = records.certifications.length
        const broken = invalidCollections.has('certifications')
        return {
          ...common,
          status: broken
            ? { label: 'Revisar', tone: 'danger' }
            : count ? base.status : { label: 'Sin contenido', tone: 'pending' },
          attention: base.attention || broken || count === 0,
          detail: `${count} ${count === 1 ? 'certificación' : 'certificaciones'}`,
          actions: [
            { label: 'Gestionar certificaciones', module: 'certifications' },
            ...(texts ? [texts] : []),
          ],
        }
      }
      case 'blog': {
        const articles = records.articles.map((item) => asRecord(item.data))
        const published = articles.filter((item) => item.status === 'published').length
        const drafts = articles.filter((item) => item.status !== 'published').length
        const missingTranslations = articles.filter((item) => {
          const translations = asRecord(item.translations)
          return !translations.es || !translations.en
        }).length
        const broken = invalidCollections.has('articles')
        const pending = drafts > 0 || missingTranslations > 0
        return {
          ...common,
          status: broken
            ? { label: 'Revisar', tone: 'danger' }
            : missingTranslations
              ? { label: 'Falta traducción', tone: 'pending' }
              : drafts
                ? { label: `${drafts} ${drafts === 1 ? 'borrador' : 'borradores'}`, tone: 'draft' }
                : base.status,
          attention: base.attention || broken || pending,
          detail: `${published} ${published === 1 ? 'publicado' : 'publicados'}${missingTranslations ? ` · ${missingTranslations} sin traducir` : ''}`,
          actions: [
            { label: 'Gestionar artículos', module: 'articles' },
            ...(texts ? [texts] : []),
          ],
        }
      }
      case 'reviews': {
        const reviews = records.reviews.map((item) => asRecord(item.data))
        const approved = reviews.filter((item) => item.approved === true).length
        const pending = reviews.length - approved
        return {
          ...common,
          status: pending
            ? { label: `${pending} ${pending === 1 ? 'pendiente' : 'pendientes'}`, tone: 'pending' }
            : base.status,
          attention: base.attention || pending > 0,
          detail: `${approved} ${approved === 1 ? 'aprobada' : 'aprobadas'} · ${pending} ${pending === 1 ? 'pendiente' : 'pendientes'}`,
          actions: [
            { label: 'Moderar reseñas', module: 'reviews' },
            ...(texts ? [texts] : []),
          ],
        }
      }
      case 'contact':
      default:
        return {
          ...common,
          ...base,
          detail: 'Formulario, canales y etiquetas',
          actions: [
            ...(texts ? [texts] : []),
            { label: 'Ajustes', module: 'siteSettings' },
          ],
        }
    }
  })

  const settingsRecord = records.siteSettings[0]
  const settings = asRecord(settingsRecord?.data)
  const identity = asRecord(settings.identity)
  const contact = asRecord(settings.contact)
  const settingsInvalid = settingsRecord ? invalidIds.has(`siteSettings:${settingsRecord.id}`) : true
  const global: SiteMapRow = {
    id: 'settings',
    seal: '',
    label: 'Identidad y contacto',
    hint: 'Nombre, cargo, disponibilidad, redes y SEO.',
    detail: [asString(identity.personName), asString(contact.email)].filter(Boolean).join(' · ') || 'Ajustes globales del sitio',
    publicPath: null,
    status: settingsInvalid
      ? { label: settingsRecord ? 'Revisar' : 'Sin inicializar', tone: 'danger' }
      : { label: 'Configurado', tone: 'live' },
    attention: settingsInvalid,
    actions: [{ label: 'Abrir ajustes', module: 'siteSettings' }],
  }

  return { chapters, global }
}
