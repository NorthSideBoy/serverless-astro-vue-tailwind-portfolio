import { bindings, defineConfig } from 'cf/config'

// Read-only analytics API for the private CMS. It holds a scoped Cloudflare
// Analytics token as a Worker secret and never receives R2 or Firebase
// service-account credentials.

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Set ${name} before building or deploying the analytics Worker.`)
  return value
}

function validateHostname(value: string, name: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(value)) {
    throw new Error(`${name} must be a bare hostname, received: ${value}`)
  }
  return value
}

function validateWorkerName(value: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value)) {
    throw new Error(`ANALYTICS_WORKER_NAME is not a valid Worker name: ${value}`)
  }
  return value
}

function validateHexId(value: string, name: string): string {
  if (!/^[a-f0-9]{32}$/.test(value)) {
    throw new Error(`${name} must be a 32-character lowercase hex identifier.`)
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

const projectId = process.env.ANALYTICS_FIREBASE_PROJECT_ID?.trim()
  || required('PUBLIC_FIREBASE_PROJECT_ID')
const workerName = validateWorkerName(process.env.ANALYTICS_WORKER_NAME?.trim() || 'portfolio-analytics')
const hostname = validateHostname(
  process.env.ANALYTICS_HOSTNAME?.trim() || 'analytics.northsideboy.dev',
  'ANALYTICS_HOSTNAME',
)
const siteHost = validateHostname(process.env.CF_SITE_HOST?.trim() || 'northsideboy.dev', 'CF_SITE_HOST')
const accountId = validateHexId(required('CF_ACCOUNT_ID'), 'CF_ACCOUNT_ID')
const siteTag = validateHexId(required('CF_SITE_TAG'), 'CF_SITE_TAG')
const allowLocalhost = process.env.ANALYTICS_ALLOW_LOCALHOST === 'true'
const origins = parseOrigins(required('ALLOWED_ORIGINS'), allowLocalhost)

export default defineConfig({
  worker: {
    name: workerName,
    entrypoint: './index.ts',
    compatibilityDate: '2026-12-05',
    domains: [hostname],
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
    env: {
      FIREBASE_PROJECT_ID: bindings.text(projectId),
      ALLOWED_ORIGINS: bindings.text(origins),
      CF_ACCOUNT_ID: bindings.text(accountId),
      CF_SITE_TAG: bindings.text(siteTag),
      CF_SITE_HOST: bindings.text(siteHost),
      CF_ANALYTICS_API_TOKEN: bindings.secret(),
    },
  },
})
