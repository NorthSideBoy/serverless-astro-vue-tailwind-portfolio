export type BuildTriggerResult = {
  buildId: string
  alreadyExists: boolean
}

/**
 * Reads the fingerprint written by the deployed static build. A missing,
 * malformed or unreachable manifest returns null so status checks degrade to
 * unknown instead of failing or guessing.
 */
export async function readDeployedFingerprint(
  siteUrl: string,
  fetcher: typeof fetch = fetch,
): Promise<string | null> {
  const base = String(siteUrl ?? '').trim().replace(/\/+$/, '')
  if (!base) return null
  try {
    const response = await fetcher(`${base}/publish-manifest.json`, {
      method: 'GET',
      cache: 'no-store',
      headers: { 'cache-control': 'no-cache' },
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) return null
    const data = await response.json().catch(() => null) as { fingerprint?: unknown } | null
    const fingerprint = typeof data?.fingerprint === 'string' ? data.fingerprint : ''
    return /^[a-f0-9]{64}$/.test(fingerprint) ? fingerprint : null
  } catch {
    return null
  }
}

/**
 * The Deploy Hook URL is a secret. It only starts a Workers Builds build for
 * the production branch; the build itself reads Firestore and deploys dist/.
 */
export async function triggerDeployHook(
  url: string,
  fetcher: typeof fetch = fetch,
): Promise<BuildTriggerResult> {
  if (!url) throw new Error('DEPLOY_HOOK_NOT_CONFIGURED')

  const response = await fetcher(url, { method: 'POST' })
  const data = await response.json().catch(() => null) as {
    success?: unknown
    result?: { build_uuid?: unknown; already_exists?: unknown }
  } | null
  if (!response.ok || data?.success !== true) {
    throw new Error(`DEPLOY_HOOK_${response.status}`)
  }

  return {
    buildId: typeof data.result?.build_uuid === 'string' ? data.result.build_uuid : '',
    alreadyExists: data.result?.already_exists === true,
  }
}
