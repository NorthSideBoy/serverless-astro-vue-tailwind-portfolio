import { bindings, defineConfig, triggers } from 'cf/config'

// This Worker is deployed separately from the static site. It never serves
// public pages and never receives an R2 credential.

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Set ${name} before building or deploying the publisher Worker.`)
  return value
}

function validateWorkerName(value: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value)) {
    throw new Error(`PUBLISH_WORKER_NAME is not a valid Worker name: ${value}`)
  }
  return value
}

function normalizeOrigin(value: string, allowLocalhost: boolean): string {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error(`ALLOWED_ORIGINS contains an invalid URL: ${value}`)
  }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error(`ALLOWED_ORIGINS must contain bare origins, received: ${value}`)
  }
  const local = url.protocol === 'http:'
    && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]')
  if (url.protocol !== 'https:' && !(allowLocalhost && local)) {
    throw new Error(`ALLOWED_ORIGINS must use HTTPS${allowLocalhost ? ' (except localhost)' : ''}: ${value}`)
  }
  return url.origin
}

function parseOrigins(value: string, allowLocalhost: boolean): string {
  const origins = [...new Set(
    value.split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) => normalizeOrigin(origin, allowLocalhost)),
  )]
  if (!origins.length) throw new Error('ALLOWED_ORIGINS must include at least one origin.')
  return origins.join(',')
}

const projectId = process.env.PUBLISH_FIREBASE_PROJECT_ID?.trim()
  || required('PUBLIC_FIREBASE_PROJECT_ID')
const workerName = validateWorkerName(process.env.PUBLISH_WORKER_NAME?.trim() || 'portfolio-publisher')
const allowLocalhost = process.env.PUBLISH_ALLOW_LOCALHOST === 'true'
const origins = parseOrigins(required('ALLOWED_ORIGINS'), allowLocalhost)
const stateKvId = required('PUBLISH_STATE_KV_ID')
const siteUrl = required('SITE_URL').replace(/\/+$/, '')

export default defineConfig({
  worker: {
    name: workerName,
    entrypoint: './index.ts',
    compatibilityDate: '2026-12-05',
    domains: ['portfolio-publisher.northsideboy.dev'],
    workersDev: false,
    previewUrls: false,
    observability: {
      enabled: true,
      headSamplingRate: 1,
      issues: { enabled: true },
      logs: {
        enabled: true,
        invocationLogs: true,
        persist: true,
        headSamplingRate: 1,
      },
      traces: {
        enabled: true,
        persist: true,
        headSamplingRate: 1,
      },
    },
    triggers: [triggers.scheduled({ schedule: '*/10 * * * *' })],
    env: {
      FIREBASE_PROJECT_ID: bindings.text(projectId),
      ALLOWED_ORIGINS: bindings.text(origins),
      SITE_URL: bindings.text(siteUrl),
      DEPLOY_HOOK_URL: bindings.secret(),
      FIREBASE_CLIENT_EMAIL: bindings.secret(),
      FIREBASE_PRIVATE_KEY: bindings.secret(),
      PUBLISH_STATE: bindings.kv({ id: stateKvId }),
    },
  },
})
