export type BuildTriggerResult = {
  buildId: string
  alreadyExists: boolean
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
