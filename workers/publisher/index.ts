import { adminUid, requireAdminToken } from './auth'
import { readContentFingerprint, type FirestoreEnv } from './firestore'
import { readDeployedFingerprint, triggerDeployHook } from './deploy'
import { readState, writeState, type PublishState, type PublisherKv } from './state'

export interface Env extends FirestoreEnv {
  DEPLOY_HOOK_URL: string
  ALLOWED_ORIGINS: string
  SITE_URL: string
  PUBLISH_STATE: PublisherKv
}

type Dependencies = {
  authenticate?: typeof requireAdminToken
  readFingerprint?: typeof readContentFingerprint
  readDeployed?: (siteUrl: string) => Promise<string | null>
  triggerBuild?: typeof triggerDeployHook
  now?: () => Date
}

const MANUAL_COOLDOWN_MS = 60_000

function normalizeOrigin(value: string): string {
  try {
    return new URL(value).origin
  } catch {
    return ''
  }
}

function allowedOrigins(env: Env): string[] {
  return (env.ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((origin) => normalizeOrigin(origin.trim()))
    .filter(Boolean)
}

function originAllowed(request: Request, env: Env): boolean {
  const origin = request.headers.get('origin')
  if (!origin) return true
  return allowedOrigins(env).includes(normalizeOrigin(origin))
}

function corsHeaders(request: Request, env: Env): Headers {
  const headers = new Headers({ 'cache-control': 'no-store' })
  const origin = request.headers.get('origin')
  if (origin && allowedOrigins(env).includes(normalizeOrigin(origin))) {
    headers.set('access-control-allow-origin', origin)
    headers.set('access-control-allow-methods', 'GET, POST, OPTIONS')
    headers.set('access-control-allow-headers', 'authorization, content-type')
    headers.set('access-control-max-age', '86400')
    headers.set('vary', 'Origin')
  }
  return headers
}

function json(body: unknown, status: number, request: Request, env: Env): Response {
  const headers = corsHeaders(request, env)
  headers.set('content-type', 'application/json; charset=utf-8')
  return new Response(JSON.stringify(body), { status, headers })
}

function audit(event: string, request: Request, details: Record<string, unknown> = {}): void {
  console.log(JSON.stringify({
    event,
    method: request.method,
    path: new URL(request.url).pathname,
    ...details,
  }))
}

function pathOf(request: Request): string {
  const pathname = new URL(request.url).pathname
  return pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname
}

async function authenticate(request: Request, env: Env, deps: Dependencies): Promise<string> {
  return (deps.authenticate ?? requireAdminToken)(request, env.FIREBASE_PROJECT_ID)
}

function cooldownRemaining(state: PublishState, now: Date): number {
  if (!state.lastBuildAt) return 0
  const last = Date.parse(state.lastBuildAt)
  if (!Number.isFinite(last)) return 0
  const remaining = MANUAL_COOLDOWN_MS - (now.getTime() - last)
  return remaining > 0 ? Math.ceil(remaining / 1000) : 0
}

export async function handlePublisherRequest(
  request: Request,
  env: Env,
  deps: Dependencies = {},
): Promise<Response> {
  const path = pathOf(request)
  const now = deps.now ?? (() => new Date())

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(request, env) })
  }

  if (path === '/health' && request.method === 'GET') {
    return json({ ok: true, service: 'portfolio-publisher' }, 200, request, env)
  }

  if (path === '/publish' && request.method === 'POST') {
    if (!originAllowed(request, env)) {
      return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403, request, env)
    }

    let token: string
    try {
      token = await authenticate(request, env, deps)
    } catch {
      return json({ error: 'UNAUTHORIZED' }, 401, request, env)
    }

    let state: PublishState
    try {
      state = await readState(env.PUBLISH_STATE)
    } catch {
      return json({ error: 'STATE_UNAVAILABLE' }, 503, request, env)
    }

    const retryAfter = cooldownRemaining(state, now())
    if (retryAfter > 0) {
      return json({ error: 'RATE_LIMITED', retryAfterSeconds: retryAfter }, 429, request, env)
    }

    // Read before triggering so the stored fingerprint reflects the content
    // this build is meant to publish. A later edit still differs and the cron
    // catches it; reading after the trigger could hide a change the build missed.
    let fingerprint = state.fingerprint
    try {
      const result = await (deps.readFingerprint ?? readContentFingerprint)(env)
      fingerprint = result.fingerprint
    } catch (cause) {
      // The manual action must still work if Firestore metadata is temporarily
      // unavailable. Keeping the old fingerprint can cause one redundant build,
      // but never loses a content change.
      console.error(JSON.stringify({
        event: 'publish_fingerprint_failed',
        uid: adminUid(token),
        message: cause instanceof Error ? cause.message : 'unknown',
      }))
    }

    let build: Awaited<ReturnType<typeof triggerDeployHook>>
    try {
      build = await (deps.triggerBuild ?? triggerDeployHook)(env.DEPLOY_HOOK_URL)
    } catch (cause) {
      console.error(JSON.stringify({
        event: 'publish_trigger_failed',
        uid: adminUid(token),
        message: cause instanceof Error ? cause.message : 'unknown',
      }))
      return json({ error: 'BUILD_TRIGGER_FAILED' }, 502, request, env)
    }

    const next: PublishState = {
      ...state,
      fingerprint,
      lastBuildAt: now().toISOString(),
      lastBuildId: build.buildId || null,
      lastReason: 'manual',
    }
    try {
      await writeState(env.PUBLISH_STATE, next)
    } catch {
      // The build is already queued; do not turn a successful trigger into an error.
      console.error(JSON.stringify({ event: 'publish_state_write_failed', uid: adminUid(token) }))
    }

    audit('publish_request', request, {
      uid: adminUid(token),
      buildId: build.buildId,
      alreadyExists: build.alreadyExists,
    })
    return json({
      ok: true,
      buildId: build.buildId,
      alreadyExists: build.alreadyExists,
    }, 202, request, env)
  }

  if (path === '/publish/status' && request.method === 'GET') {
    if (!originAllowed(request, env)) {
      return json({ error: 'ORIGIN_NOT_ALLOWED' }, 403, request, env)
    }

    try {
      await authenticate(request, env, deps)
    } catch {
      return json({ error: 'UNAUTHORIZED' }, 401, request, env)
    }

    let state: PublishState
    try {
      state = await readState(env.PUBLISH_STATE)
    } catch {
      return json({ error: 'STATE_UNAVAILABLE' }, 503, request, env)
    }

    // Compare the stored publication fingerprint with the live public graph
    // so the CMS can tell whether there are saved changes waiting to publish.
    // A missing baseline or a transient Firestore failure yields null (unknown)
    // instead of blocking the status response.
    const readFingerprint = deps.readFingerprint ?? readContentFingerprint
    const readDeployed = deps.readDeployed ?? ((siteUrl: string) => readDeployedFingerprint(siteUrl))
    let pendingChanges: boolean | null = null
    let deployedFingerprint: string | null = null

    const liveCheck = state.fingerprint
      ? readFingerprint(env).then((live) => {
        pendingChanges = live.fingerprint !== state.fingerprint
      }).catch((cause: unknown) => {
        console.error(JSON.stringify({
          event: 'publish_status_fingerprint_failed',
          message: cause instanceof Error ? cause.message : 'unknown',
        }))
      })
      : Promise.resolve()
    const deployedCheck = readDeployed(env.SITE_URL ?? '').then((fingerprint) => {
      deployedFingerprint = fingerprint
    }).catch((cause: unknown) => {
      console.error(JSON.stringify({
        event: 'publish_status_deployed_failed',
        message: cause instanceof Error ? cause.message : 'unknown',
      }))
    })
    await Promise.all([liveCheck, deployedCheck])

    const deployedStatus = state.fingerprint && deployedFingerprint
      ? (deployedFingerprint === state.fingerprint ? 'current' : 'outdated')
      : 'unknown'

    return json({
      ok: true,
      configured: Boolean(env.DEPLOY_HOOK_URL),
      state,
      pendingChanges,
      deployed: {
        status: deployedStatus,
        fingerprint: deployedFingerprint,
      },
      manualRetryAfterSeconds: cooldownRemaining(state, now()),
    }, 200, request, env)
  }

  return json({ error: 'NOT_FOUND' }, 404, request, env)
}

async function persistState(env: Env, state: PublishState, event: string): Promise<boolean> {
  try {
    await writeState(env.PUBLISH_STATE, state)
    return true
  } catch (cause) {
    console.error(JSON.stringify({
      event,
      message: cause instanceof Error ? cause.message : 'unknown',
    }))
    return false
  }
}

/**
 * Runs every ten minutes. The first run stores a baseline; later runs compare
 * the public content fingerprint and trigger one Deploy Hook when it changes.
 */
export async function handleScheduled(env: Env, deps: Dependencies = {}): Promise<void> {
  const now = deps.now ?? (() => new Date())
  let state: PublishState
  try {
    state = await readState(env.PUBLISH_STATE)
  } catch {
    console.error(JSON.stringify({ event: 'publish_state_read_failed' }))
    return
  }

  let fingerprint: string
  let checkedAt: string
  try {
    const result = await (deps.readFingerprint ?? readContentFingerprint)(env)
    fingerprint = result.fingerprint
    checkedAt = result.checkedAt
  } catch (cause) {
    console.error(JSON.stringify({
      event: 'publish_content_check_failed',
      message: cause instanceof Error ? cause.message : 'unknown',
    }))
    return
  }

  if (!state.fingerprint) {
    if (await persistState(env, { ...state, fingerprint, checkedAt }, 'publish_state_write_failed')) {
      console.log(JSON.stringify({ event: 'publish_baseline' }))
    }
    return
  }

  if (state.fingerprint === fingerprint) {
    await persistState(env, { ...state, checkedAt }, 'publish_state_write_failed')
    return
  }

  let build: Awaited<ReturnType<typeof triggerDeployHook>>
  try {
    build = await (deps.triggerBuild ?? triggerDeployHook)(env.DEPLOY_HOOK_URL)
  } catch (cause) {
    console.error(JSON.stringify({
      event: 'publish_trigger_failed',
      source: 'content-change',
      message: cause instanceof Error ? cause.message : 'unknown',
    }))
    // Keep the previous fingerprint so the next cron run retries this change.
    await persistState(env, { ...state, checkedAt }, 'publish_state_write_failed')
    return
  }

  const persisted = await persistState(env, {
    fingerprint,
    checkedAt,
    lastBuildAt: now().toISOString(),
    lastBuildId: build.buildId || null,
    lastReason: 'content-change',
  }, 'publish_state_write_failed')
  if (persisted) {
    console.log(JSON.stringify({
      event: 'publish_content_change',
      buildId: build.buildId,
      alreadyExists: build.alreadyExists,
    }))
  }
}

export default {
  fetch: (request: Request, env: Env) => handlePublisherRequest(request, env),
  scheduled: (_controller: unknown, env: Env) => handleScheduled(env),
}
