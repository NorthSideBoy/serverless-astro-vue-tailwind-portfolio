import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose'
import { beforeAll, describe, expect, it } from 'vitest'
import { adminUid, requireAdminToken } from '../workers/media/auth'

const project = 'portfolio-fixture'
const now = Math.floor(Date.now() / 1000)
let key: CryptoKey
let verifier: ReturnType<typeof createLocalJWKSet>

beforeAll(async () => {
  const pair = await generateKeyPair('RS256', { extractable: true })
  key = pair.privateKey
  verifier = createLocalJWKSet({ keys: [{ ...await exportJWK(pair.publicKey), kid: 'test-key', alg: 'RS256' }] })
})

async function token(claims: { admin?: boolean; audience?: string; issuer?: string; expires?: number; authTime?: number } = {}) {
  return new SignJWT({ admin: claims.admin ?? true, auth_time: claims.authTime ?? now })
    .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
    .setSubject('admin-uid')
    .setIssuedAt(now)
    .setExpirationTime(claims.expires ?? now + 3600)
    .setIssuer(claims.issuer ?? `https://securetoken.google.com/${project}`)
    .setAudience(claims.audience ?? project)
    .sign(key)
}

function request(bearer: string): Request {
  return new Request('https://admin-media.example.test/assets', {
    headers: { authorization: `Bearer ${bearer}` },
  })
}

describe('Firebase administrator token validation', () => {
  it('accepts an RS256 signature from the trusted key and the intended project and claim', async () => {
    const signed = await token()
    expect(await requireAdminToken(request(signed), project, verifier)).toBe(signed)
    expect(adminUid(signed)).toBe('admin-uid')
  })

  it('rejects a valid signature without the administrator claim', async () => {
    await expect(requireAdminToken(request(await token({ admin: false })), project, verifier)).rejects.toThrow('UNAUTHORIZED')
  })

  it('rejects another Firebase project and expired or future-authenticated tokens', async () => {
    for (const claims of [
      { audience: 'other' },
      { issuer: 'https://securetoken.google.com/other' },
      { expires: now - 60 },
      { authTime: now + 60 },
    ]) {
      await expect(requireAdminToken(request(await token(claims)), project, verifier)).rejects.toThrow('UNAUTHORIZED')
    }
  })

  it('rejects a missing bearer credential', async () => {
    await expect(requireAdminToken(new Request('https://admin-media.example.test/assets'), project, verifier))
      .rejects.toThrow('UNAUTHORIZED')
  })
})
