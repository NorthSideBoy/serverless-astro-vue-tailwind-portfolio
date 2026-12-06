import { collectionSchemas, type CollectionName } from '@/data/schemas/registry'
import { validateContentGraph, type ContentGraph } from '@/data/schemas/graph'

export interface AdminRecord {
  id: string
  data: Record<string, unknown>
}

export type AdminCollection = CollectionName | 'forms'

export const editorialCollections = [
  'siteSettings', 'siteSections', 'stackGroups', 'technologies', 'experience',
  'projects', 'education', 'certifications', 'articles', 'reviews',
] as const satisfies readonly CollectionName[]

export type EditorialCollection = (typeof editorialCollections)[number]

export function isEditorialCollection(value: string): value is EditorialCollection {
  return editorialCollections.some((collection) => collection === value)
}

export function validateRecord(
  collection: CollectionName,
  documentId: string,
  data: unknown,
): { data?: Record<string, unknown>; error?: string } {
  const result = collectionSchemas[collection].element.safeParse(data)
  if (!result.success) {
    return {
      error: result.error.issues.slice(0, 8)
        .map((issue) => `${issue.path.join('.') || 'documento'}: ${issue.message}`)
        .join('; '),
    }
  }
  if (result.data.id !== documentId) {
    return { error: 'El campo id debe coincidir con el identificador del documento.' }
  }
  return { data: result.data as Record<string, unknown> }
}

type LoadRecords = (collection: CollectionName) => Promise<AdminRecord[]>

/**
 * Validate a create, edit or delete against the same content graph used by the
 * public build. This is the browser-side safety net now that the CMS talks to
 * Firestore directly; the build remains the final publication gate.
 */
export async function validateEditorialChange(
  load: LoadRecords,
  collection: EditorialCollection,
  id: string,
  replacement?: Record<string, unknown>,
): Promise<string[]> {
  const rows = await Promise.all(
    editorialCollections.map(async (name) => [name, await load(name)] as const),
  )
  const raw = Object.fromEntries(editorialCollections.map((name, index) => [
    name,
    rows[index]![1]
      .filter((row) => !(name === collection && row.id === id))
      .map((row) => row.data),
  ])) as Record<CollectionName, Record<string, unknown>[]>

  if (replacement) raw[collection].push(replacement)

  // A pending visitor review can reference a project or experience. It is not
  // part of the public graph, but deleting a referenced record would make that
  // review impossible to approve later.
  const projectIds = new Set(raw.projects.map((row) => row.id))
  const experienceIds = new Set(raw.experience.map((row) => row.id))
  for (const review of raw.reviews) {
    for (const experienceId of Array.isArray(review.experienceIds) ? review.experienceIds : []) {
      if (!experienceIds.has(experienceId)) {
        return [`reviews/${String(review.id)}: la experiencia ${String(experienceId)} ya no existiría`]
      }
    }
    for (const projectSlug of Array.isArray(review.projectSlugs) ? review.projectSlugs : []) {
      if (!projectIds.has(projectSlug)) {
        return [`reviews/${String(review.id)}: el proyecto ${String(projectSlug)} ya no existiría`]
      }
    }
  }

  const graph = {} as ContentGraph
  for (const name of editorialCollections) {
    const documents = name === 'reviews'
      ? raw.reviews.filter((review) => review.approved === true)
      : raw[name]
    if (name !== 'reviews' && documents.length === 0) return [`${name}: no puede quedar vacío`]
    for (const document of documents) {
      if (typeof document.id !== 'string') return [`${name}: documento sin ID`]
      const checked = validateRecord(name, document.id, document)
      if (checked.error) return [`${name}/${document.id}: ${checked.error}`]
    }
    Object.assign(graph, { [name]: documents })
  }
  return validateContentGraph(graph)
}
