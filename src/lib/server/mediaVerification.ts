import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { hasMediaPrefix } from '@/data/mediaPaths'

export type VerifyMediaOptions = {
  fetcher?: typeof fetch
  concurrency?: number
  timeoutMs?: number
  skip?: boolean
}

/** Collect every relative media path stored in the editorial graph. */
export function collectMediaPaths(value: unknown, paths = new Set<string>()): string[] {
  if (typeof value === 'string') {
    if (hasMediaPrefix(value)) paths.add(value)
    return [...paths]
  }
  if (Array.isArray(value)) {
    for (const item of value) collectMediaPaths(item, paths)
    return [...paths]
  }
  if (value && typeof value === 'object') {
    for (const item of Object.values(value)) collectMediaPaths(item, paths)
  }
  return [...paths]
}

/**
 * Fail the production build when an editorial media path does not exist in R2.
 * This catches a typo or a deleted object before broken images reach the site.
 */
export async function verifyMediaObjects(
  paths: Iterable<string>,
  base: string,
  options: VerifyMediaOptions = {},
): Promise<string[]> {
  const unique = [...new Set(paths)].sort()
  if (
    options.skip
    || process.env.CONTENT_SOURCE === 'fixture'
    || process.env.SKIP_MEDIA_CHECK === '1'
    || unique.length === 0
  ) return unique

  const fetcher = options.fetcher ?? fetch
  const concurrency = Math.max(1, options.concurrency ?? 6)
  const timeoutMs = options.timeoutMs ?? 5_000
  const failures: string[] = []
  let next = 0

  const workers = Array.from({ length: Math.min(concurrency, unique.length) }, async () => {
    for (;;) {
      const index = next++
      if (index >= unique.length) return
      const path = unique[index]!
      try {
        const response = await fetcher(`${base}${path}`, {
          method: 'HEAD',
          signal: AbortSignal.timeout(timeoutMs),
        })
        if (!response.ok) failures.push(`${path} (${response.status})`)
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : String(cause)
        failures.push(`${path} (${message})`)
      }
    }
  })

  await Promise.all(workers)
  if (failures.length) {
    throw new Error(
      `Missing or unreachable R2 media objects (${failures.length}):\n${failures.sort().join('\n')}\n` +
        'Fix the Firestore paths or upload the objects. Set SKIP_MEDIA_CHECK=1 only for an emergency build.',
    )
  }
  return unique
}

/** Write a deployable manifest so operators can see exactly what the build used. */
export async function writeMediaManifest(
  paths: Iterable<string>,
  base: string,
  output = resolve('.astro/media-manifest.json'),
): Promise<string> {
  const manifest = {
    generatedAt: new Date().toISOString(),
    base,
    paths: [...new Set(paths)].sort(),
  }
  await mkdir(dirname(output), { recursive: true })
  await writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
  return output
}
