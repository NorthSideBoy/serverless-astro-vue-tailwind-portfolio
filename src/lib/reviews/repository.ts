import type { Firestore } from 'firebase/firestore/lite'
import {
  normalizeRoles,
  normalizeGooglePhotoUrl,
  REVIEW_LIMITS,
  type ReviewDraft,
} from '@/data/reviews'
import { newDocumentId, schemaVersion } from '@/data/schemas/primitives'
import type { Locale } from '@/data/schemas/primitives'
import { timestampToMillis } from '@/lib/timestampMillis'
import type { ReviewSessionUser } from './auth'

export type ReviewRecord = {
  id: string
  anchorId: string
  approved: boolean
  draft: ReviewDraft
  author: {
    name: string
    email: string
    photoUrl: string | null
  }
  createdAt: number
  updatedAt: number
}

function invalidDocument(): Error {
  return Object.assign(new Error('review/invalid-document'), {
    code: 'review/invalid-document',
  })
}

function stringValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim() ? value : null
}

function stringArray(value: unknown, max: number): string[] {
  if (!Array.isArray(value)) return []
  return value
    .filter((item): item is string => typeof item === 'string' && item.length > 0)
    .slice(0, max)
}

function localeValue(value: unknown): Locale {
  return value === 'en' ? 'en' : 'es'
}

function documentDataToRecord(data: unknown, documentId: string): ReviewRecord {
  if (typeof data !== 'object' || data === null) throw invalidDocument()

  const record = data as Record<string, unknown>
  const author = record.author
  if (typeof author !== 'object' || author === null) throw invalidDocument()

  const authorRecord = author as Record<string, unknown>
  const id = stringValue(record.id) ?? documentId
  const anchorId = stringValue(record.anchorId)
  const quote = stringValue(record.quote)
  const name = stringValue(authorRecord.name)
  const email = stringValue(authorRecord.email)
  if (!id || !anchorId || !quote || !name || !email || typeof record.approved !== 'boolean') {
    throw invalidDocument()
  }

  return {
    id,
    anchorId,
    approved: record.approved,
    author: {
      name,
      email,
      photoUrl: normalizeGooglePhotoUrl(
        typeof authorRecord.photoUrl === 'string' ? authorRecord.photoUrl : null,
      ),
    },
    draft: {
      anchorId,
      roles: normalizeRoles(stringArray(authorRecord.roles, REVIEW_LIMITS.rolesMax)),
      experienceIds: stringArray(record.experienceIds, REVIEW_LIMITS.relationsMax),
      projectIds: stringArray(record.projectIds, REVIEW_LIMITS.relationsMax),
      rating: typeof record.rating === 'number'
        && Number.isInteger(record.rating)
        && record.rating >= REVIEW_LIMITS.ratingMin
        && record.rating <= REVIEW_LIMITS.ratingMax
        ? record.rating
        : null,
      quote,
      locale: localeValue(record.locale),
    },
    createdAt: timestampToMillis(record.createdAt),
    updatedAt: timestampToMillis(record.updatedAt),
  }
}

/**
 * The review document ID is a UUID, so the owner is resolved through the
 * `authorUid` field. Firestore Rules only allow this list query for the
 * signed-in owner (or the administrator).
 */
export async function getOwnReview(
  db: Firestore,
  uid: string,
): Promise<ReviewRecord | null> {
  const { collection, getDocs, limit, query, where } = await import('firebase/firestore/lite')
  const snapshot = await getDocs(
    query(collection(db, 'reviews'), where('authorUid', '==', uid), limit(1)),
  )
  if (snapshot.empty) return null
  const document = snapshot.docs[0]!
  return documentDataToRecord(document.data(), document.id)
}

function reviewPayload(user: ReviewSessionUser, draft: ReviewDraft) {
  if (
    draft.rating === null
    || !Number.isInteger(draft.rating)
    || draft.rating < REVIEW_LIMITS.ratingMin
    || draft.rating > REVIEW_LIMITS.ratingMax
  ) {
    throw Object.assign(new Error('review/invalid-rating'), {
      code: 'review/invalid-rating',
    })
  }

  return {
    locale: draft.locale,
    author: {
      provider: 'Google',
      name: user.displayName,
      email: user.email,
      photoUrl: user.photoUrl,
      roles: normalizeRoles(draft.roles).slice(0, REVIEW_LIMITS.rolesMax),
    },
    rating: draft.rating,
    quote: draft.quote.trim(),
    experienceIds: draft.experienceIds.slice(0, REVIEW_LIMITS.relationsMax),
    projectIds: draft.projectIds.slice(0, REVIEW_LIMITS.relationsMax),
  }
}

export async function createReview(
  db: Firestore,
  user: ReviewSessionUser,
  draft: ReviewDraft,
): Promise<string> {
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore/lite')
  const id = newDocumentId()
  await setDoc(doc(db, 'reviews', id), {
    id,
    schemaVersion,
    anchorId: draft.anchorId,
    source: 'visitor',
    authorUid: user.uid,
    approved: false,
    ...reviewPayload(user, draft),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  })
  return id
}

export async function updateReview(
  db: Firestore,
  reviewId: string,
  user: ReviewSessionUser,
  draft: ReviewDraft,
): Promise<void> {
  const { doc, serverTimestamp, updateDoc } = await import('firebase/firestore/lite')
  await updateDoc(doc(db, 'reviews', reviewId), {
    ...reviewPayload(user, draft),
    schemaVersion,
    updatedAt: serverTimestamp(),
  })
}
