import { getFirebaseAuth } from '@/lib/firebase/client'

/**
 * The login gate only needs Auth. Keep it in a small module so the access
 * screen does not download the Firestore repository, Zod schemas and editors.
 */
export async function hasAdminAccess(forceRefresh = false): Promise<boolean> {
  const auth = await getFirebaseAuth()
  const user = auth.currentUser
  if (!user) return false
  const token = await user.getIdTokenResult(forceRefresh)
  return token.claims.admin === true
}
