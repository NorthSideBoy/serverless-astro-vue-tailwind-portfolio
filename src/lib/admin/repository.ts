import { getFirebaseAuth, getFirestoreDatabase } from '@/lib/firebase/client'
import type { CollectionName } from '@/data/schemas/registry'
import { newDocumentId, schemaVersion, uuidSchema } from '@/data/schemas/primitives'
import { ADMIN_FORM_READ_LIMIT } from './limits'
import { isOrderableCollection, nextOrderAfter, verifyOrderSnapshot, type OrderableCollection } from './order'
import { documentsMatch, staleDocumentMessage } from './concurrency'
import { prepareArticleForSave } from './articleDates'
import {
  editorialCollections,
  isEditorialCollection,
  validateEditorialChange,
  validateRecord,
  type AdminCollection,
  type AdminRecord,
  type EditorialCollection,
} from './validation'

async function getDb() {
  return getFirestoreDatabase()
}

async function getSdk() {
  return import('firebase/firestore/lite')
}


export async function listRecords(collectionName: AdminCollection): Promise<AdminRecord[]> {
  const [{ getDocs, collection, query, orderBy, limit }, db] = await Promise.all([getSdk(), getDb()])
  const reference = collection(db, collectionName)
  const snapshot = collectionName === 'forms'
    ? await getDocs(query(reference, orderBy('createdAt', 'desc'), limit(ADMIN_FORM_READ_LIMIT)))
    : await getDocs(reference)
  return snapshot.docs.map((document) => ({
    id: document.id,
    data: document.data() as Record<string, unknown>,
  }))
}

async function loadEditorial(name: (typeof editorialCollections)[number]): Promise<AdminRecord[]> {
  return listRecords(name)
}

export async function saveRecord(
  collection: EditorialCollection | 'reviews',
  data: Record<string, unknown>,
  creating: boolean,
  expected?: Record<string, unknown>,
): Promise<AdminRecord> {
  if (collection === 'reviews') throw new Error('Las reseñas se moderan desde su módulo.')
  const id = String(data.id ?? '') || newDocumentId()
  if (!uuidSchema.safeParse(id).success) {
    throw new Error('El identificador del registro no es válido.')
  }
  if (creating && (collection === 'siteSections' || collection === 'siteSettings')) {
    throw new Error('Los textos del sitio son fijos y no se pueden crear.')
  }

  const [{ doc, getDoc, runTransaction, Timestamp }, db] = await Promise.all([getSdk(), getDb()])
  const reference = doc(db, collection, id)
  const existing = await getDoc(reference)
  if (creating && existing.exists()) throw new Error('Ya existe un documento con ese identificador.')
  if (!creating && !existing.exists()) throw new Error('El documento ya no existe. Recarga el panel.')

  // Publication order is assigned from a fresh read at create time so two
  // editors working from stale caches cannot pick the same next position.
  let input = data
  if (creating && isOrderableCollection(collection)) {
    const rows = await loadEditorial(collection)
    input = { ...data, order: nextOrderAfter(rows) }
  }

  const savedAt = Timestamp.now()
  const now = savedAt.toDate().toISOString()
  const createdAt = creating ? savedAt : existing.data()?.createdAt
  const fields = collection === 'articles'
    ? prepareArticleForSave(input, existing.exists() ? existing.data() : null, now)
    : input
  const candidate: Record<string, unknown> = {
    ...fields,
    id,
    schemaVersion,
    createdAt,
    updatedAt: savedAt,
  }
  const checked = validateRecord(collection, id, candidate)
  if (checked.error) throw new Error(checked.error)
  const normalized = checked.data!

  const issues = await validateEditorialChange(loadEditorial, collection, id, normalized)
  if (issues.length) throw new Error(issues.slice(0, 8).join('; '))

  let persisted: Record<string, unknown> = normalized
  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(reference)
    if (creating ? current.exists() : !current.exists()) throw new Error(staleDocumentMessage)
    if (!creating && (!expected || !documentsMatch(current.data(), expected))) {
      throw new Error(staleDocumentMessage)
    }
    // Reuse the same timestamp that prepared the article dates so the
    // persisted document cannot drift from the validated candidate.
    persisted = {
      ...normalized,
      createdAt: creating ? savedAt : current.data()?.createdAt,
      updatedAt: savedAt,
    }
    transaction.set(reference, persisted)
  })
  return { id, data: persisted }
}

export type ReviewPatch = {
  approved?: boolean
  order?: number
  rating?: number
  quote?: string
  experienceIds?: string[]
  projectIds?: string[]
  /** Only editorial reviews can change their R2 author photo. Null removes it. */
  photo?: string | null
  /** Non-destructive framing of the editorial photo. Null removes it. */
  photoFocus?: { x: number; y: number } | null
  photoZoom?: number | null
}

/**
 * Save the editable part of a review. Identity, source, locale, anchor and
 * timestamps are never written here; Firestore Rules reject them too.
 * The caller decides whether to change approval; the review queue returns an
 * approved review to pending when its content changes.
 */
export async function saveReviewContent(
  id: string,
  patch: ReviewPatch,
  expected: Record<string, unknown>,
): Promise<AdminRecord> {
  if (patch.approved !== undefined && typeof patch.approved !== 'boolean') {
    throw new Error('La aprobación no es válida.')
  }
  if (patch.order !== undefined && (!Number.isInteger(patch.order) || patch.order < 0)) {
    throw new Error('El orden debe ser un entero no negativo.')
  }
  if (
    patch.rating !== undefined
    && (!Number.isInteger(patch.rating) || patch.rating < 1 || patch.rating > 5)
  ) {
    throw new Error('La valoración debe ser un entero entre 1 y 5.')
  }

  const [{ doc, getDoc, runTransaction, Timestamp }, db] = await Promise.all([getSdk(), getDb()])
  const reference = doc(db, 'reviews', id)
  const snapshot = await getDoc(reference)
  if (!snapshot.exists()) throw new Error('La reseña ya no existe. Recarga el panel.')

  const existing = snapshot.data() as Record<string, unknown>
  const updates: Record<string, unknown> = {}
  const next: Record<string, unknown> = { ...existing }

  for (const key of ['approved', 'order', 'rating', 'quote', 'experienceIds', 'projectIds'] as const) {
    if (patch[key] === undefined) continue
    updates[key] = patch[key]
    next[key] = patch[key]
  }
  const photoChanged = patch.photo !== undefined
    || patch.photoFocus !== undefined
    || patch.photoZoom !== undefined
  if (photoChanged) {
    if (existing.source !== 'editorial') throw new Error('La foto de las reseñas de visitantes no se edita aquí.')
    const existingAuthor = existing.author as Record<string, unknown>
    const author = { ...existingAuthor }
    if (patch.photo !== undefined) {
      if (patch.photo === null) delete author.photo
      else author.photo = patch.photo
    }
    if (patch.photoFocus !== undefined) {
      if (patch.photoFocus === null) delete author.photoFocus
      else author.photoFocus = patch.photoFocus
    }
    if (patch.photoZoom !== undefined) {
      if (patch.photoZoom === null) delete author.photoZoom
      else author.photoZoom = patch.photoZoom
    }
    next.author = author
    updates.author = author
  }

  if (Object.keys(updates).length === 0) return { id, data: existing }

  const existingAuthor = existing.author as Record<string, unknown>
  const contentChanged = (patch.rating !== undefined && patch.rating !== existing.rating)
    || (patch.quote !== undefined && patch.quote !== existing.quote)
    || (patch.experienceIds !== undefined
      && JSON.stringify(patch.experienceIds) !== JSON.stringify(existing.experienceIds))
    || (patch.projectIds !== undefined
      && JSON.stringify(patch.projectIds) !== JSON.stringify(existing.projectIds))
    || (patch.photo !== undefined && patch.photo !== (existingAuthor.photo ?? null))
    || (patch.photoFocus !== undefined
      && JSON.stringify(patch.photoFocus) !== JSON.stringify(existingAuthor.photoFocus ?? null))
    || (patch.photoZoom !== undefined && patch.photoZoom !== (existingAuthor.photoZoom ?? null))
  if (existing.approved === true && contentChanged && patch.approved !== false) {
    throw new Error('Editar el contenido de una reseña aprobada requiere devolverla a pendientes.')
  }

  const now = Timestamp.now()
  next.schemaVersion = schemaVersion
  updates.schemaVersion = schemaVersion
  next.updatedAt = now
  updates.updatedAt = now

  const checked = validateRecord('reviews', id, next)
  if (checked.error) throw new Error(checked.error)

  const issues = await validateEditorialChange(loadEditorial, 'reviews', id, checked.data)
  if (issues.length) throw new Error(issues.slice(0, 8).join('; '))

  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(reference)
    if (!current.exists() || !documentsMatch(current.data(), expected)) {
      throw new Error(staleDocumentMessage)
    }
    transaction.update(reference, updates)
  })
  return { id, data: next }
}

/**
 * Persist the publication order of one collection in a single transaction. The
 * caller sends every record in the exact order the dialog displayed, plus the
 * order values it saw when it opened. A changed list or a changed position is
 * rejected instead of silently overwriting another session.
 */
export async function reorderRecords(
  collection: OrderableCollection,
  ids: readonly string[],
  expected: Readonly<Record<string, number | null>>,
): Promise<void> {
  if (!isOrderableCollection(collection)) throw new Error('Esta colección no admite orden de publicación.')
  if (!ids.length) return
  if (ids.length > 500) throw new Error('No se pueden reordenar más de 500 registros de una vez.')
  for (const id of ids) {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new Error('El orden contiene un identificador no válido.')
  }

  const rows = await listRecords(collection)
  const current = collection === 'reviews'
    ? rows.filter((row) => row.data.approved === true)
    : rows
  const issue = verifyOrderSnapshot(current, ids, expected)
  if (issue) throw new Error(issue)

  for (const row of current) {
    const checked = validateRecord(collection, row.id, row.data)
    if (checked.error) {
      const label = collection === 'reviews' ? 'La reseña' : 'El registro'
      throw new Error(`${label} ${row.id} no se puede ordenar: ${checked.error}`)
    }
  }

  const [{ runTransaction, doc }, db] = await Promise.all([getSdk(), getDb()])
  await runTransaction(db, async (transaction) => {
    const snapshots = await Promise.all(ids.map((id) => transaction.get(doc(db, collection, id))))
    if (snapshots.some((snapshot) => !snapshot.exists()
      || (collection === 'reviews' && snapshot.data().approved !== true)
      || (snapshot.data().order ?? null) !== expected[snapshot.id])) {
      throw new Error('La lista cambió en otra sesión. Recarga la lista antes de ordenar.')
    }
    ids.forEach((id, index) => transaction.update(doc(db, collection, id), { order: index }))
  })
}

export async function inspectDelete(collection: CollectionName, id: string): Promise<string[]> {
  if (collection === 'siteSections' || collection === 'siteSettings' || collection === 'reviews') {
    return ['Este registro no se puede eliminar desde el panel.']
  }
  if (!isEditorialCollection(collection)) return ['Colección no admitida.']
  return validateEditorialChange(loadEditorial, collection, id)
}

export async function deleteRecord(
  collection: CollectionName,
  id: string,
  expected: Record<string, unknown>,
): Promise<void> {
  if (collection === 'siteSections' || collection === 'siteSettings' || collection === 'reviews') {
    throw new Error('Este registro no se puede eliminar desde el panel.')
  }
  if (!isEditorialCollection(collection)) throw new Error('Colección no admitida.')

  const issues = await validateEditorialChange(loadEditorial, collection, id)
  if (issues.length) throw new Error(issues.slice(0, 8).join('; '))

  const [{ doc, runTransaction }, db] = await Promise.all([getSdk(), getDb()])
  const reference = doc(db, collection, id)
  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(reference)
    if (!current.exists() || !documentsMatch(current.data(), expected)) {
      throw new Error(staleDocumentMessage)
    }
    transaction.delete(reference)
  })
}

/**
 * Delete private visitor data with an audit record in the same transaction.
 * The audit document reuses the deleted UUID so Rules can verify both writes;
 * the caller passes the snapshot it displayed to reject a stale deletion.
 */
export async function deletePrivateRecord(
  collection: 'forms' | 'reviews',
  id: string,
  expected: Record<string, unknown>,
): Promise<void> {
  if (!id) throw new Error('Falta el identificador del registro.')
  const auth = await getFirebaseAuth()
  const actorUid = auth.currentUser?.uid
  if (!actorUid) throw new Error('La sesión ya no es válida. Vuelve a iniciar sesión.')

  const [{ collection: collectionRef, doc, runTransaction, serverTimestamp }, db] = await Promise.all([getSdk(), getDb()])
  const reference = doc(db, collection, id)
  // Deterministic audit ID lets Firestore Rules verify that the same
  // transaction deleted the record and appended its audit entry.
  const audit = doc(collectionRef(db, 'adminAudit'), id)
  const auditId = audit.id
  await runTransaction(db, async (transaction) => {
    const current = await transaction.get(reference)
    if (!current.exists() || !documentsMatch(current.data(), expected)) {
      throw new Error(staleDocumentMessage)
    }
    transaction.set(audit, {
      id: auditId,
      action: 'delete',
      collection,
      recordId: id,
      actorUid,
      at: serverTimestamp(),
      schemaVersion,
    })
    transaction.delete(reference)
  })
}
