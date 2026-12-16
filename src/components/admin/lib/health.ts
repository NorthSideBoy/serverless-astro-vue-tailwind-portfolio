import { collectionSchemas, type CollectionName } from '@/data/schemas/registry'
import { normalizeLegacyEditorialDocument } from '@/data/schemas/legacy'
import type { AdminCollection, AdminRecord } from '@/lib/admin/validation'
import type { ModuleKey } from './collections'
import { collectionConfigs, sectionLabel } from './collections'
import { asRecord, asString } from './shared'
import { recordHeading } from './factories'
import { humanizeIssueMessage, pathLabel } from './validation'

export type AttentionTone = 'danger' | 'pending' | 'info'

export type AttentionItem = {
  id: string
  title: string
  detail?: string
  tone: AttentionTone
  module: ModuleKey
  recordId?: string
  filter?: string
}

export type HealthSnapshot = {
  metrics: {
    reviewsPending: number
    articlesDraft: number
    messagesUnread: number
    invalidRecords: number
    missingTranslations: number
  }
  unavailable: {
    reviews: boolean
    articles: boolean
    messages: boolean
    invalid: boolean
  }
  attention: AttentionItem[]
  checks: {
    id: string
    label: string
    detail: string
    state: 'ok' | 'warn'
  }[]
  invalid: { collection: CollectionName; id: string; message: string }[]
}

function invalidRecordMessage(collection: CollectionName, data: Record<string, unknown>): string {
  const result = collectionSchemas[collection].element.safeParse(
    normalizeLegacyEditorialDocument(collection, data),
  )
  if (result.success) return ''
  const issue = result.error.issues[0]
  if (!issue) return 'Documento inválido'
  const path = issue.path.join('.')
  return `${path ? pathLabel(path) : 'Documento'}: ${humanizeIssueMessage(issue.message)}`
}

export function computeHealth(
  records: Record<AdminCollection, AdminRecord[]>,
  messagesUnread: number,
  loadStates?: Partial<Record<AdminCollection, { status: string }>>,
): HealthSnapshot {
  const failed = (collection: AdminCollection) => loadStates?.[collection]?.status === 'error'
  const unavailable = {
    reviews: failed('reviews'),
    articles: failed('articles'),
    messages: failed('forms'),
    invalid: Object.values(loadStates ?? {}).some((state) => state?.status === 'error'),
  }
  const invalid: HealthSnapshot['invalid'] = []
  const collections = Object.keys(collectionConfigs) as CollectionName[]
  for (const collection of collections) {
    for (const row of records[collection]) {
      const message = invalidRecordMessage(collection, asRecord(row.data))
      if (message) invalid.push({ collection, id: row.id, message })
    }
  }

  const articles = records.articles
  const drafts = articles.filter((row) => asRecord(row.data).status === 'draft')
  const missingTranslations = articles.filter((row) => {
    const data = asRecord(row.data)
    const translations = asRecord(data.translations)
    return !translations.es || !translations.en
  })
  const pendingReviews = records.reviews.filter((row) => asRecord(row.data).approved !== true)
  const sectionsInvalid = records.siteSections.filter((row) => {
    const result = collectionSchemas.siteSections.element.safeParse(
      normalizeLegacyEditorialDocument('siteSections', asRecord(row.data)),
    )
    return !result.success
  })

  const technologyIds = new Set(records.technologies.map((row) => row.id))
  const experienceIds = new Set(records.experience.map((row) => row.id))
  const projectIds = new Set(records.projects.map((row) => row.id))
  const stackGroupIds = new Set(records.stackGroups.map((row) => row.id))
  const broken: { collection: CollectionName; id: string; title: string; detail: string }[] = []
  for (const row of records.projects) {
    const data = asRecord(row.data)
    const title = recordHeading('projects', data)
    const tech = Array.isArray(data.tech) ? data.tech : []
    for (const reference of tech) {
      const id = asString(asRecord(reference).id)
      if (id && !technologyIds.has(id)) broken.push({ collection: 'projects', id: row.id, title, detail: 'una tecnología que ya no existe' })
    }
    for (const id of Array.isArray(data.experienceIds) ? data.experienceIds : []) {
      if (typeof id === 'string' && !experienceIds.has(id)) broken.push({ collection: 'projects', id: row.id, title, detail: 'una experiencia que ya no existe' })
    }
  }
  for (const row of records.experience) {
    const data = asRecord(row.data)
    const title = recordHeading('experience', data)
    for (const reference of Array.isArray(data.tech) ? data.tech : []) {
      const id = asString(asRecord(reference).id)
      if (id && !technologyIds.has(id)) broken.push({ collection: 'experience', id: row.id, title, detail: 'una tecnología que ya no existe' })
    }
  }
  for (const row of records.technologies) {
    const groupId = asRecord(row.data).stackGroupId
    if (typeof groupId === 'string' && !stackGroupIds.has(groupId)) {
      broken.push({ collection: 'technologies', id: row.id, title: recordHeading('technologies', asRecord(row.data)), detail: 'un grupo del stack que ya no existe' })
    }
  }
  for (const row of records.reviews) {
    const data = asRecord(row.data)
    const title = recordHeading('reviews', data)
    for (const id of Array.isArray(data.experienceIds) ? data.experienceIds : []) {
      if (typeof id === 'string' && !experienceIds.has(id)) broken.push({ collection: 'reviews', id: row.id, title, detail: 'una experiencia que ya no existe' })
    }
    for (const id of Array.isArray(data.projectIds) ? data.projectIds : []) {
      if (typeof id === 'string' && !projectIds.has(id)) broken.push({ collection: 'reviews', id: row.id, title, detail: 'un proyecto que ya no existe' })
    }
  }

  const attention: AttentionItem[] = []
  if (pendingReviews.length) {
    attention.push({
      id: 'pending-reviews',
      title: `${pendingReviews.length} ${pendingReviews.length === 1 ? 'reseña pendiente' : 'reseñas pendientes'}`,
      tone: 'pending',
      module: 'reviews',
    })
  }
  if (drafts.length) {
    attention.push({
      id: 'drafts',
      title: `${drafts.length} ${drafts.length === 1 ? 'artículo en borrador' : 'artículos en borrador'}`,
      tone: 'info',
      module: 'articles',
      filter: 'draft',
    })
  }
  if (missingTranslations.length) {
    attention.push({
      id: 'translations',
      title: `${missingTranslations.length} ${missingTranslations.length === 1 ? 'artículo sin traducción completa' : 'artículos sin traducción completa'}`,
      detail: 'Solo se publican las versiones completas.',
      tone: 'info',
      module: 'articles',
      filter: 'missing',
    })
  }
  if (messagesUnread) {
    attention.push({
      id: 'messages',
      title: `${messagesUnread} ${messagesUnread === 1 ? 'mensaje sin leer' : 'mensajes sin leer'}`,
      tone: 'info',
      module: 'forms',
    })
  }
  if (sectionsInvalid.length) {
    attention.push({
      id: 'sections',
      title: `${sectionsInvalid.length} ${sectionsInvalid.length === 1 ? 'sección incompleta' : 'secciones incompletas'}`,
      detail: sectionsInvalid.map((row) => {
        const data = asRecord(row.data)
        return sectionLabel(data.sectionId ?? data.slug)
      }).join(' · '),
      tone: 'danger',
      module: 'siteSections',
      recordId: sectionsInvalid[0]!.id,
    })
  }
  if (broken.length) {
    const first = broken[0]!
    const singular = collectionConfigs[first.collection].singular
    attention.push({
      id: 'relations',
      title: `${broken.length} ${broken.length === 1 ? 'relación rota' : 'relaciones rotas'}`,
      detail: `${singular}${first.title ? ` «${first.title}»` : ''}: ${first.detail}.`,
      tone: 'danger',
      module: first.collection,
      recordId: first.id,
    })
  }
  for (const entry of invalid.slice(0, 6)) {
    if (entry.collection === 'siteSections') continue
    const row = records[entry.collection].find((candidate) => candidate.id === entry.id)
    const heading = row ? recordHeading(entry.collection, asRecord(row.data)) : entry.id
    attention.push({
      id: `invalid-${entry.collection}-${entry.id}`,
      title: `${collectionConfigs[entry.collection].singular} con errores`,
      detail: `${heading || entry.id} · ${entry.message}`,
      tone: 'danger',
      module: entry.collection,
      recordId: entry.id,
    })
  }

  const checks: HealthSnapshot['checks'] = [
    {
      id: 'reviews',
      label: 'Moderación de reseñas',
      detail: unavailable.reviews
        ? 'No verificable mientras falten las reseñas.'
        : pendingReviews.length
          ? `${pendingReviews.length} por moderar`
          : 'Todas las reseñas están moderadas.',
      state: unavailable.reviews || pendingReviews.length ? 'warn' : 'ok',
    },
    {
      id: 'schema',
      label: 'Documentos válidos',
      detail: unavailable.invalid
        ? 'No se pudieron cargar todas las colecciones; el recuento no está disponible.'
        : invalid.length
          ? `${invalid.length} ${invalid.length === 1 ? 'documento necesita revisión' : 'documentos necesitan revisión'}`
          : 'Todos los documentos son válidos.',
      state: unavailable.invalid || invalid.length ? 'warn' : 'ok',
    },
    {
      id: 'relations',
      label: 'Relaciones',
      detail: unavailable.invalid
        ? 'No verificable mientras falte una colección.'
        : broken.length
          ? `${broken.length} ${broken.length === 1 ? 'relación rota' : 'relaciones rotas'}`
          : 'Todas las relaciones existen.',
      state: unavailable.invalid || broken.length ? 'warn' : 'ok',
    },
    {
      id: 'translations',
      label: 'Traducciones',
      detail: unavailable.articles
        ? 'No verificable mientras falten los artículos.'
        : missingTranslations.length
          ? `${missingTranslations.length} artículos sin traducción completa`
          : 'Los artículos tienen traducción completa.',
      state: unavailable.articles || missingTranslations.length ? 'warn' : 'ok',
    },
  ]

  return {
    metrics: {
      reviewsPending: pendingReviews.length,
      articlesDraft: drafts.length,
      messagesUnread,
      invalidRecords: invalid.length,
      missingTranslations: missingTranslations.length,
    },
    unavailable,
    attention,
    checks,
    invalid,
  }
}
