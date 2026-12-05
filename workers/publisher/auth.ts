import { createRemoteJWKSet, jwtVerify, type JWTVerifyGetKey } from 'jose'

// Firebase publishes the keys used to sign ID tokens at this JWKS endpoint.
// jose caches and refreshes the keys; no Firebase service account is needed.
const keys = createRemoteJWKSet(new URL(
  'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com',
))

export async function requireAdminToken(request: Request, projectId: string, verifier: JWTVerifyGetKey = keys): Promise<string> {
  const header = request.headers.get('authorization') ?? ''
  if (!header.startsWith('Bearer ') || !projectId) throw new Error('UNAUTHORIZED')
  const token = header.slice(7).trim()
  if (!token) throw new Error('UNAUTHORIZED')
  try {
    const { payload } = await jwtVerify(token, verifier, {
      algorithms: ['RS256'],
      audience: projectId,
      issuer: `https://securetoken.google.com/${projectId}`,
      clockTolerance: 5,
    })
    const now = Math.floor(Date.now() / 1000)
    if (!payload.sub || payload.sub.length > 128
      || typeof payload.exp !== 'number'
      || typeof payload.iat !== 'number' || payload.iat > now + 5
      || typeof payload.auth_time !== 'number' || payload.auth_time > payload.iat
      || payload.admin !== true) throw new Error('UNAUTHORIZED')
    return token
  } catch {
    throw new Error('UNAUTHORIZED')
  }
}

/**
 * The token has already been verified by requireAdminToken. This helper only
 * reads the subject for audit logs; it never trusts an unverified token.
 */
export function adminUid(token: string): string {
  try {
    const encoded = token.split('.')[1]
    if (!encoded) return ''
    const base64 = encoded.replaceAll('-', '+').replaceAll('_', '/')
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')
    const payload = JSON.parse(atob(padded)) as { sub?: unknown }
    return typeof payload.sub === 'string' ? payload.sub : ''
  } catch {
    return ''
  }
}
