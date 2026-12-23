import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { readContentFingerprint, type FirestoreEnv } from '../../../workers/publisher/firestore'

export const PUBLISH_MANIFEST_FILENAME = 'publish-manifest.json'

export type PublishManifest = {
  fingerprint: string
  generatedAt: string
}

function fingerprintEnv(): FirestoreEnv | null {
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim()
  const privateKey = process.env.FIREBASE_PRIVATE_KEY
  if (!clientEmail || !privateKey) return null
  const projectId = process.env.PUBLISH_FIREBASE_PROJECT_ID?.trim()
    || process.env.PUBLIC_FIREBASE_PROJECT_ID?.trim()
    || process.env.FIREBASE_PROJECT_ID?.trim()
    || 'northsideboy-portfolio'
  return {
    FIREBASE_PROJECT_ID: projectId,
    FIREBASE_CLIENT_EMAIL: clientEmail,
    FIREBASE_PRIVATE_KEY: privateKey,
  }
}

/**
 * Records the content fingerprint this build deployed so the Publisher Worker
 * can confirm whether the public site already serves the last requested
 * publication. A missing credential or transient failure skips the manifest
 * instead of blocking the build; the CMS treats it as an unknown deployment.
 */
export async function writePublishManifest(
  output = resolve('.astro', PUBLISH_MANIFEST_FILENAME),
  deps: {
    env?: FirestoreEnv | null
    readFingerprint?: typeof readContentFingerprint
    now?: Date
  } = {},
): Promise<PublishManifest | null> {
  await rm(output, { force: true })
  const env = deps.env === undefined ? fingerprintEnv() : deps.env
  if (!env) {
    console.warn('Publish manifest skipped: FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are required.')
    return null
  }
  try {
    const { fingerprint } = await (deps.readFingerprint ?? readContentFingerprint)(env)
    const manifest: PublishManifest = {
      fingerprint,
      generatedAt: (deps.now ?? new Date()).toISOString(),
    }
    await mkdir(dirname(output), { recursive: true })
    await writeFile(output, `${JSON.stringify(manifest, null, 2)}\n`, 'utf8')
    return manifest
  } catch (cause) {
    console.warn(`Publish manifest skipped: ${cause instanceof Error ? cause.message : 'fingerprint failed'}`)
    return null
  }
}
