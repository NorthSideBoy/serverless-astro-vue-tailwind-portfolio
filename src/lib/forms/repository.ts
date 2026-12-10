import type { Firestore } from 'firebase/firestore/lite'
import type { ContactMessagePayload } from '@/data/contact'
import { newDocumentId, schemaVersion } from '@/data/schemas/primitives'

/**
 * Contact messages live in one private collection. The browser may only
 * create a document, and only for the signed-in Google account; reads,
 * updates and deletes are denied by Firestore rules and stay available to the
 * Admin SDK and the Console.
 */
export const CONTACT_COLLECTION = 'forms'

export async function createContactMessage(
  db: Firestore,
  message: ContactMessagePayload,
): Promise<string> {
  const { doc, serverTimestamp, setDoc } = await import('firebase/firestore/lite')
  const id = newDocumentId()
  await setDoc(doc(db, CONTACT_COLLECTION, id), {
    id,
    schemaVersion,
    ...message,
    createdAt: serverTimestamp(),
  })
  return id
}
