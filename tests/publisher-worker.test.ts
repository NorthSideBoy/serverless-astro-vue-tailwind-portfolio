import {
  createLocalJWKSet,
  exportJWK,
  exportPKCS8,
  generateKeyPair,
  SignJWT,
} from 'jose'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { adminUid, requireAdminToken } from '../workers/publisher/auth'
import { readDeployedFingerprint, triggerDeployHook } from '../workers/publisher/deploy'
import { PUBLIC_COLLECTIONS, getAccessToken, readContentFingerprint } from '../workers/publisher/firestore'
import { handlePublisherRequest, handleScheduled, type Env } from '../workers/publisher/index'
import type { PublishState, PublisherKv } from '../workers/publisher/state'

const origin = 'https://portfolio.example.test'
const project = 'portfolio-fixture'
const nowSeconds = Math.floor(Date.now() / 1000)

type FakeKv = PublisherKv & { dump: () => PublishState | null }

function fakeKv(initial: PublishState | null = null): FakeKv {
  const store = new Map<string, string>()
  if (initial) store.set('publish-state', JSON.stringify(initial))
  return {
    get: vi.fn(async (_key: string, type?: string) => {
      const value = store.get('publish-state')
      if (value === undefined) return null
      return type === 'json' ? JSON.parse(value) : value
    }),
    put: vi.fn(async (_key: string, value: string) => {
      store.set('publish-state', value)
    }),
    dump: () => {
      const value = store.get('publish-state')
      return value ? JSON.parse(value) as PublishState : null
    },
  } as unknown as FakeKv
}

function makeEnv(kv: FakeKv = fakeKv()): Env {
  return {
    FIREBASE_PROJECT_ID: project,
    FIREBASE_CLIENT_EMAIL: 'reader@example.test',
    FIREBASE_PRIVATE_KEY: 'unused',
    DEPLOY_HOOK_URL: 'https://hooks.example.test/deploy',
    ALLOWED_ORIGINS: origin,
    SITE_URL: 'https://site.example.test',
    PUBLISH_STATE: kv,
  }
}

function request(
  method: string,
  path = '/publish',
  options: { origin?: string | null; authorization?: string | null } = {},
): Request {
  const headers: Record<string, string> = {}
  const requestOrigin = options.origin === undefined ? origin : options.origin
  const authorization = options.authorization === undefined ? 'Bearer verified-admin-token' : options.authorization
  if (requestOrigin) headers.origin = requestOrigin
  if (authorization) headers.authorization = authorization
  return new Request(`https://publish.example.test${path}`, { method, headers })
}

const emptyState: PublishState = {
  fingerprint: null,
  checkedAt: null,
  lastBuildAt: null,
  lastBuildId: null,
  lastReason: null,
}

describe('publisher administrator token validation', () => {
  let key: CryptoKey
  let verifier: ReturnType<typeof createLocalJWKSet>

  beforeAll(async () => {
    const pair = await generateKeyPair('RS256', { extractable: true })
    key = pair.privateKey
    verifier = createLocalJWKSet({
      keys: [{ ...await exportJWK(pair.publicKey), kid: 'test-key', alg: 'RS256' }],
    })
  })

  async function token(claims: { admin?: boolean; audience?: string; issuer?: string; expires?: number } = {}) {
    return new SignJWT({ admin: claims.admin ?? true, auth_time: nowSeconds })
      .setProtectedHeader({ alg: 'RS256', kid: 'test-key' })
      .setSubject('admin-uid')
      .setIssuedAt(nowSeconds)
      .setExpirationTime(claims.expires ?? nowSeconds + 3600)
      .setIssuer(claims.issuer ?? `https://securetoken.google.com/${project}`)
      .setAudience(claims.audience ?? project)
      .sign(key)
  }

  function signedRequest(bearer: string): Request {
    return new Request('https://publish.example.test/publish', {
      headers: { authorization: `Bearer ${bearer}` },
    })
  }

  it('accepts an administrator token for the intended project', async () => {
    const signed = await token()
    expect(await requireAdminToken(signedRequest(signed), project, verifier)).toBe(signed)
    expect(adminUid(signed)).toBe('admin-uid')
  })

  it('rejects non-admin, foreign project, expired and missing tokens', async () => {
    await expect(requireAdminToken(signedRequest(await token({ admin: false })), project, verifier))
      .rejects.toThrow('UNAUTHORIZED')
    await expect(requireAdminToken(signedRequest(await token({ audience: 'other' })), project, verifier))
      .rejects.toThrow('UNAUTHORIZED')
    await expect(requireAdminToken(signedRequest(await token({ expires: nowSeconds - 60 })), project, verifier))
      .rejects.toThrow('UNAUTHORIZED')
    await expect(requireAdminToken(new Request('https://publish.example.test/publish'), project, verifier))
      .rejects.toThrow('UNAUTHORIZED')
  })
})

describe('publisher HTTP boundary', () => {
  it('exposes a health endpoint without authentication', async () => {
    const response = await handlePublisherRequest(request('GET', '/health', { authorization: null }), makeEnv())
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({ ok: true, service: 'portfolio-publisher' })
  })

  it('rejects foreign origins and unauthenticated publishes before triggering builds', async () => {
    const env = makeEnv()
    const triggerBuild = vi.fn(async () => ({ buildId: 'build-1', alreadyExists: false }))

    const foreign = await handlePublisherRequest(
      request('POST', '/publish', { origin: 'https://other.test' }),
      env,
      { triggerBuild, authenticate: vi.fn(async () => 'token') },
    )
    expect(foreign.status).toBe(403)
    expect(triggerBuild).not.toHaveBeenCalled()

    const denied = await handlePublisherRequest(request('POST', '/publish'), env, {
      triggerBuild,
      authenticate: async () => { throw new Error('UNAUTHORIZED') },
    })
    expect(denied.status).toBe(401)
    expect(triggerBuild).not.toHaveBeenCalled()
  })

  it('allows an explicitly configured localhost CMS origin for status reads', async () => {
    const localOrigin = 'http://localhost:4321'
    const response = await handlePublisherRequest(
      request('GET', '/publish/status', { origin: localOrigin }),
      { ...makeEnv(), ALLOWED_ORIGINS: `${localOrigin},${origin}` },
      { authenticate: vi.fn(async () => 'token'), readDeployed: vi.fn(async () => null) },
    )
    expect(response.status).toBe(200)
    expect(response.headers.get('access-control-allow-origin')).toBe(localOrigin)
  })

  it('queues a build and records the request with the current fingerprint', async () => {
    const kv = fakeKv()
    const env = makeEnv(kv)
    const order: string[] = []
    const readFingerprint = vi.fn(async () => {
      order.push('fingerprint')
      return { fingerprint: 'b', checkedAt: '2026-12-05T11:59:00.000Z' }
    })
    const triggerBuild = vi.fn(async () => {
      order.push('build')
      return { buildId: 'build-1', alreadyExists: false }
    })
    const response = await handlePublisherRequest(request('POST', '/publish'), env, {
      readFingerprint,
      triggerBuild,
      authenticate: vi.fn(async () => 'token'),
      now: () => new Date('2026-12-05T12:00:00.000Z'),
    })

    expect(response.status).toBe(202)
    expect(await response.json()).toEqual({ ok: true, buildId: 'build-1', alreadyExists: false })
    expect(order).toEqual(['fingerprint', 'build'])
    expect(triggerBuild).toHaveBeenCalledWith(env.DEPLOY_HOOK_URL)
    expect(kv.dump()).toMatchObject({
      fingerprint: 'b',
      lastBuildAt: '2026-12-05T12:00:00.000Z',
      lastBuildId: 'build-1',
      lastReason: 'manual',
    })
  })

  it('does not request a duplicate build when the cron runs after a manual publish', async () => {
    const kv = fakeKv({ ...emptyState, fingerprint: 'a' })
    const readFingerprint = vi.fn(async () => ({ fingerprint: 'b', checkedAt: '2026-12-05T12:00:00.000Z' }))
    const triggerBuild = vi.fn(async () => ({ buildId: 'build-1', alreadyExists: false }))

    const response = await handlePublisherRequest(request('POST', '/publish'), makeEnv(kv), {
      readFingerprint,
      triggerBuild,
      authenticate: vi.fn(async () => 'token'),
      now: () => new Date('2026-12-05T12:00:00.000Z'),
    })
    expect(response.status).toBe(202)

    triggerBuild.mockClear()
    await handleScheduled(makeEnv(kv), { readFingerprint, triggerBuild })

    expect(triggerBuild).not.toHaveBeenCalled()
    expect(kv.dump()).toMatchObject({ fingerprint: 'b', lastReason: 'manual' })
  })

  it('keeps the previous fingerprint when the manual refresh fails', async () => {
    const kv = fakeKv({ ...emptyState, fingerprint: 'a' })
    const triggerBuild = vi.fn(async () => ({ buildId: 'build-1', alreadyExists: false }))
    const response = await handlePublisherRequest(request('POST', '/publish'), makeEnv(kv), {
      readFingerprint: vi.fn(async () => { throw new Error('FIRESTORE_DOWN') }),
      triggerBuild,
      authenticate: vi.fn(async () => 'token'),
      now: () => new Date('2026-12-05T12:00:00.000Z'),
    })

    expect(response.status).toBe(202)
    expect(triggerBuild).toHaveBeenCalledTimes(1)
    expect(kv.dump()).toMatchObject({
      fingerprint: 'a',
      lastBuildAt: '2026-12-05T12:00:00.000Z',
      lastReason: 'manual',
    })
  })

  it('rate limits a manual publish while a recent build was requested', async () => {
    const kv = fakeKv({
      ...emptyState,
      lastBuildAt: '2026-12-05T11:59:50.000Z',
    })
    const triggerBuild = vi.fn(async () => ({ buildId: 'build-1', alreadyExists: false }))
    const response = await handlePublisherRequest(request('POST', '/publish'), makeEnv(kv), {
      triggerBuild,
      authenticate: vi.fn(async () => 'token'),
      now: () => new Date('2026-12-05T12:00:00.000Z'),
    })

    expect(response.status).toBe(429)
    expect(triggerBuild).not.toHaveBeenCalled()
  })

  it('reports a deploy hook failure without advancing the fingerprint', async () => {
    const kv = fakeKv({ ...emptyState, fingerprint: 'a' })
    const response = await handlePublisherRequest(request('POST', '/publish'), makeEnv(kv), {
      readFingerprint: vi.fn(async () => ({ fingerprint: 'b', checkedAt: '2026-12-05T12:00:00.000Z' })),
      triggerBuild: vi.fn(async () => { throw new Error('DEPLOY_HOOK_500') }),
      authenticate: vi.fn(async () => 'token'),
    })

    expect(response.status).toBe(502)
    expect(kv.dump()).toMatchObject({
      fingerprint: 'a',
      lastBuildAt: null,
      lastBuildId: null,
      lastReason: null,
    })
  })

  it('returns the last state to an authenticated administrator', async () => {
    const state: PublishState = {
      ...emptyState,
      fingerprint: 'abc',
      checkedAt: '2026-12-05T11:55:00.000Z',
      lastBuildId: 'build-0',
      lastReason: 'content-change',
    }
    const readFingerprint = vi.fn(async () => ({
      fingerprint: 'abc',
      checkedAt: '2026-12-05T12:00:00.000Z',
    }))
    const response = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv(state)), {
      authenticate: vi.fn(async () => 'token'),
      readFingerprint,
      readDeployed: vi.fn(async () => 'abc'),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      ok: true,
      configured: true,
      state,
      pendingChanges: false,
      deployed: { status: 'current', fingerprint: 'abc' },
      manualRetryAfterSeconds: 0,
    })
    expect(readFingerprint).toHaveBeenCalledTimes(1)
  })

  it('reports the remaining manual cooldown from any recent build request', async () => {
    const state: PublishState = {
      ...emptyState,
      fingerprint: 'abc',
      lastBuildAt: '2026-12-05T11:59:30.000Z',
      lastBuildId: 'build-1',
      lastReason: 'content-change',
    }
    const response = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv(state)), {
      authenticate: vi.fn(async () => 'token'),
      readFingerprint: vi.fn(async () => ({ fingerprint: 'abc', checkedAt: '2026-12-05T12:00:00.000Z' })),
      readDeployed: vi.fn(async () => 'abc'),
      now: () => new Date('2026-12-05T12:00:00.000Z'),
    })

    expect(response.status).toBe(200)
    expect(await response.json()).toMatchObject({ manualRetryAfterSeconds: 30 })
  })

  it('reports whether the deployed site matches the last requested fingerprint', async () => {
    const state: PublishState = {
      ...emptyState,
      fingerprint: 'abc',
      lastBuildAt: '2026-12-05T11:55:00.000Z',
      lastBuildId: 'build-0',
      lastReason: 'manual',
    }
    const authenticate = vi.fn(async () => 'token')
    const readFingerprint = vi.fn(async () => ({ fingerprint: 'abc', checkedAt: '2026-12-05T12:00:00.000Z' }))

    const current = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv(state)), {
      authenticate,
      readFingerprint,
      readDeployed: vi.fn(async () => 'abc'),
    })
    expect(await current.json()).toMatchObject({
      deployed: { status: 'current', fingerprint: 'abc' },
    })

    const outdated = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv(state)), {
      authenticate,
      readFingerprint,
      readDeployed: vi.fn(async () => 'def'),
    })
    expect(await outdated.json()).toMatchObject({
      deployed: { status: 'outdated', fingerprint: 'def' },
    })

    const unknown = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv(state)), {
      authenticate,
      readFingerprint,
      readDeployed: vi.fn(async () => null),
    })
    expect(await unknown.json()).toMatchObject({
      deployed: { status: 'unknown', fingerprint: null },
    })

    const noBaseline = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv()), {
      authenticate,
      readDeployed: vi.fn(async () => 'abc'),
    })
    expect(await noBaseline.json()).toMatchObject({
      pendingChanges: null,
      deployed: { status: 'unknown', fingerprint: 'abc' },
    })
  })

  it('reports saved changes waiting to publish and degrades to unknown', async () => {
    const state: PublishState = {
      ...emptyState,
      fingerprint: 'abc',
      lastBuildAt: '2026-12-05T11:55:00.000Z',
      lastBuildId: 'build-0',
      lastReason: 'manual',
    }
    const authenticate = vi.fn(async () => 'token')

    const pending = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv(state)), {
      authenticate,
      readFingerprint: vi.fn(async () => ({ fingerprint: 'def', checkedAt: '2026-12-05T12:05:00.000Z' })),
      readDeployed: vi.fn(async () => 'abc'),
    })
    expect(pending.status).toBe(200)
    expect(await pending.json()).toMatchObject({ pendingChanges: true, deployed: { status: 'current', fingerprint: 'abc' } })

    const baseline = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv()), {
      authenticate,
      readFingerprint: vi.fn(async () => ({ fingerprint: 'abc', checkedAt: '2026-12-05T12:05:00.000Z' })),
      readDeployed: vi.fn(async () => 'abc'),
    })
    expect(baseline.status).toBe(200)
    expect(await baseline.json()).toMatchObject({ pendingChanges: null, deployed: { status: 'unknown', fingerprint: 'abc' } })

    const failed = await handlePublisherRequest(request('GET', '/publish/status'), makeEnv(fakeKv(state)), {
      authenticate,
      readFingerprint: vi.fn(async () => { throw new Error('FIRESTORE_DOWN') }),
      readDeployed: vi.fn(async () => 'abc'),
    })
    expect(failed.status).toBe(200)
    expect(await failed.json()).toMatchObject({ pendingChanges: null, state, deployed: { status: 'current', fingerprint: 'abc' } })
  })
})

describe('publisher content cron', () => {
  it('stores a baseline without building on the first run', async () => {
    const kv = fakeKv()
    const triggerBuild = vi.fn(async () => ({ buildId: 'build-1', alreadyExists: false }))
    await handleScheduled(makeEnv(kv), {
      readFingerprint: vi.fn(async () => ({ fingerprint: 'a', checkedAt: '2026-12-05T12:00:00.000Z' })),
      triggerBuild,
    })

    expect(triggerBuild).not.toHaveBeenCalled()
    expect(kv.dump()).toMatchObject({ fingerprint: 'a', checkedAt: '2026-12-05T12:00:00.000Z' })
  })

  it('does not build when the fingerprint is unchanged', async () => {
    const kv = fakeKv({ ...emptyState, fingerprint: 'a' })
    const triggerBuild = vi.fn(async () => ({ buildId: 'build-1', alreadyExists: false }))
    await handleScheduled(makeEnv(kv), {
      readFingerprint: vi.fn(async () => ({ fingerprint: 'a', checkedAt: '2026-12-05T12:05:00.000Z' })),
      triggerBuild,
    })

    expect(triggerBuild).not.toHaveBeenCalled()
    expect(kv.dump()).toMatchObject({ fingerprint: 'a', checkedAt: '2026-12-05T12:05:00.000Z' })
  })

  it('triggers one build when public content changes', async () => {
    const kv = fakeKv({ ...emptyState, fingerprint: 'a' })
    const triggerBuild = vi.fn(async () => ({ buildId: 'build-2', alreadyExists: false }))
    await handleScheduled(makeEnv(kv), {
      readFingerprint: vi.fn(async () => ({ fingerprint: 'b', checkedAt: '2026-12-05T12:10:00.000Z' })),
      triggerBuild,
      now: () => new Date('2026-12-05T12:10:00.000Z'),
    })

    expect(triggerBuild).toHaveBeenCalledTimes(1)
    expect(kv.dump()).toMatchObject({
      fingerprint: 'b',
      lastBuildAt: '2026-12-05T12:10:00.000Z',
      lastBuildId: 'build-2',
      lastReason: 'content-change',
    })
  })

  it('keeps the previous fingerprint when the build trigger fails so the next run retries', async () => {
    const kv = fakeKv({ ...emptyState, fingerprint: 'a' })
    await handleScheduled(makeEnv(kv), {
      readFingerprint: vi.fn(async () => ({ fingerprint: 'b', checkedAt: '2026-12-05T12:10:00.000Z' })),
      triggerBuild: vi.fn(async () => { throw new Error('DEPLOY_HOOK_500') }),
    })

    expect(kv.dump()).toMatchObject({ fingerprint: 'a', checkedAt: '2026-12-05T12:10:00.000Z' })
  })
})

describe('publisher content fingerprint', () => {
  function fetchFor(updateTime = '2026-12-05T09:00:00Z'): typeof fetch {
    return vi.fn(async (_input: URL | RequestInfo, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        structuredQuery: { from: Array<{ collectionId: string }>; select: { fields: Array<{ fieldPath: string }> }; where?: unknown }
      }
      const collection = body.structuredQuery.from[0]!.collectionId
      expect(body.structuredQuery.select.fields).toEqual(
        collection === 'articles'
          ? [{ fieldPath: '__name__' }, { fieldPath: 'scheduledFor' }]
          : [{ fieldPath: '__name__' }],
      )
      if (collection === 'reviews') {
        expect(body.structuredQuery.where).toEqual({
          fieldFilter: {
            field: { fieldPath: 'approved' },
            op: 'EQUAL',
            value: { booleanValue: true },
          },
        })
      }
      return new Response(JSON.stringify([
        { document: { name: `${collection}/one`, updateTime } },
        { document: { name: `${collection}/two`, updateTime } },
      ]), { status: 200 })
    }) as unknown as typeof fetch
  }

  it('queries only metadata for every public collection and approved reviews', async () => {
    const fetcher = fetchFor()
    const result = await readContentFingerprint(makeEnv(), { fetcher, accessToken: 'token' })

    expect(fetcher).toHaveBeenCalledTimes(PUBLIC_COLLECTIONS.length + 1)
    expect(result.fingerprint).toMatch(/^[a-f0-9]{64}$/)
  })

  it('is stable across document order and changes when an update time changes', async () => {
    const first = await readContentFingerprint(makeEnv(), { fetcher: fetchFor('2026-12-05T09:00:00Z'), accessToken: 'token' })
    const second = await readContentFingerprint(makeEnv(), { fetcher: fetchFor('2026-12-05T09:00:00Z'), accessToken: 'token' })
    const changed = await readContentFingerprint(makeEnv(), { fetcher: fetchFor('2026-12-05T10:00:00Z'), accessToken: 'token' })

    expect(first.fingerprint).toBe(second.fingerprint)
    expect(changed.fingerprint).not.toBe(first.fingerprint)
  })

  it('changes the fingerprint when a scheduled article reaches its publication date', async () => {
    const fetcher = vi.fn(async (_input: URL | RequestInfo, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as {
        structuredQuery: { from: Array<{ collectionId: string }> }
      }
      const collection = body.structuredQuery.from[0]!.collectionId
      if (collection === 'articles') {
        return new Response(JSON.stringify([{
          document: {
            name: 'articles/scheduled',
            updateTime: '2026-12-05T09:00:00Z',
            fields: { scheduledFor: { stringValue: '2026-12-10' } },
          },
        }]), { status: 200 })
      }
      return new Response(JSON.stringify([]), { status: 200 })
    }) as unknown as typeof fetch

    const before = await readContentFingerprint(makeEnv(), {
      fetcher,
      accessToken: 'token',
      now: new Date('2026-12-09T23:55:00Z'),
    })
    const due = await readContentFingerprint(makeEnv(), {
      fetcher,
      accessToken: 'token',
      now: new Date('2026-12-10T00:05:00Z'),
    })
    expect(due.fingerprint).not.toBe(before.fingerprint)
  })
})

describe('publisher build trigger', () => {
  it('parses a deploy hook response and reports an in-flight build', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({
      success: true,
      result: { build_uuid: 'build-9', already_exists: true },
    }), { status: 200 })) as unknown as typeof fetch

    await expect(triggerDeployHook('https://hooks.example.test/deploy', fetcher)).resolves.toEqual({
      buildId: 'build-9',
      alreadyExists: true,
    })
    expect(fetcher).toHaveBeenCalledWith('https://hooks.example.test/deploy', { method: 'POST' })
  })

  it('rejects missing hooks and failed responses', async () => {
    await expect(triggerDeployHook('')).rejects.toThrow('DEPLOY_HOOK_NOT_CONFIGURED')
    const fetcher = vi.fn(async () => new Response('{}', { status: 500 })) as unknown as typeof fetch
    await expect(triggerDeployHook('https://hooks.example.test/deploy', fetcher)).rejects.toThrow('DEPLOY_HOOK_500')
  })
})

describe('publisher deployed manifest reader', () => {
  it('reads a valid fingerprint manifest without caching', async () => {
    const fingerprint = 'a'.repeat(64)
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ fingerprint }), { status: 200 })) as unknown as typeof fetch
    await expect(readDeployedFingerprint('https://site.example.test/', fetcher)).resolves.toBe(fingerprint)
    expect(fetcher).toHaveBeenCalledWith(
      'https://site.example.test/publish-manifest.json',
      expect.objectContaining({ method: 'GET', cache: 'no-store' }),
    )
  })

  it('returns null when the manifest is missing, malformed or unreachable', async () => {
    const notFound = vi.fn(async () => new Response('', { status: 404 })) as unknown as typeof fetch
    const invalid = vi.fn(async () => new Response(JSON.stringify({ fingerprint: 'nope' }), { status: 200 })) as unknown as typeof fetch
    const offline = vi.fn(async () => { throw new Error('NETWORK_DOWN') }) as unknown as typeof fetch

    await expect(readDeployedFingerprint('https://site.example.test', notFound)).resolves.toBeNull()
    await expect(readDeployedFingerprint('https://site.example.test', invalid)).resolves.toBeNull()
    await expect(readDeployedFingerprint('https://site.example.test', offline)).resolves.toBeNull()
    await expect(readDeployedFingerprint('', notFound)).resolves.toBeNull()
  })
})

describe('publisher service account token', () => {
  it('signs an assertion and caches the OAuth token', async () => {
    const pair = await generateKeyPair('RS256', { extractable: true })
    const privateKey = await exportPKCS8(pair.privateKey)
    const fetcher = vi.fn(async (_input: URL | RequestInfo, init?: RequestInit) => {
      const body = new URLSearchParams(String(init?.body))
      expect(body.get('grant_type')).toBe('urn:ietf:params:oauth:grant-type:jwt-bearer')
      expect(body.get('assertion')?.split('.')).toHaveLength(3)
      return new Response(JSON.stringify({ access_token: 'access-token', expires_in: 3600 }), { status: 200 })
    }) as unknown as typeof fetch

    const env = {
      FIREBASE_PROJECT_ID: 'token-test-project',
      FIREBASE_CLIENT_EMAIL: `reader-${Date.now()}@example.test`,
      FIREBASE_PRIVATE_KEY: privateKey,
    }

    await expect(getAccessToken(env, fetcher)).resolves.toBe('access-token')
    await expect(getAccessToken(env, fetcher)).resolves.toBe('access-token')
    expect(fetcher).toHaveBeenCalledTimes(1)
  })
})
