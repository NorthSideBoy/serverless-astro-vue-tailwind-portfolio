import { bindings, defineConfig } from 'cf/config'

// This Worker is deployed separately from the static Astro site. Never bind
// the R2 bucket to public pages or ship a storage credential to the browser.

function required(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Set ${name} before building or deploying the media Worker.`)
  return value
}

function validateHostname(value: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)+$/.test(value)) {
    throw new Error(`ADMIN_MEDIA_HOSTNAME must be a bare hostname, received: ${value}`)
  }
  return value
}

function validateWorkerName(value: string): string {
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(value)) {
    throw new Error(`MEDIA_WORKER_NAME is not a valid Worker name: ${value}`)
  }
  return value
}

function normalizeOrigin(value: string, allowLocalhost: boolean): string {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    throw new Error(`ADMIN_MEDIA_ALLOWED_ORIGINS contains an invalid URL: ${value}`)
  }
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
    throw new Error(`ADMIN_MEDIA_ALLOWED_ORIGINS must contain bare origins, received: ${value}`)
  }
  const local = url.protocol === 'http:'
    && (url.hostname === 'localhost' || url.hostname === '127.0.0.1' || url.hostname === '[::1]')
  if (url.protocol !== 'https:' && !(allowLocalhost && local)) {
    throw new Error(`ADMIN_MEDIA_ALLOWED_ORIGINS must use HTTPS${allowLocalhost ? ' (except localhost)' : ''}: ${value}`)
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
  if (!origins.length) throw new Error('ADMIN_MEDIA_ALLOWED_ORIGINS must include at least one origin.')
  return origins.join(',')
}

const bucket = required('R2_BUCKET')
const projectId = process.env.MEDIA_FIREBASE_PROJECT_ID?.trim()
  || required('PUBLIC_FIREBASE_PROJECT_ID')
const workerName = validateWorkerName(process.env.MEDIA_WORKER_NAME?.trim() || 'portfolio-admin-media')
const hostname = validateHostname(process.env.ADMIN_MEDIA_HOSTNAME?.trim() || 'admin-media.northsideboy.dev')
const allowLocalhost = process.env.ADMIN_MEDIA_ALLOW_LOCALHOST === 'true'
const origins = parseOrigins(required('ADMIN_MEDIA_ALLOWED_ORIGINS'), allowLocalhost)

export default defineConfig({
  worker: {
    name: workerName,
    entrypoint: './index.ts',
    compatibilityDate: '2026-12-04',
    // Cloudflare creates the proxied DNS record and an advanced certificate
    // for this exact hostname. ADMIN_MEDIA_HOSTNAME must match the production
    // custom domain; this repository has no staging environment.
    domains: [hostname],
    // Explicit: production must not expose generated workers.dev or preview URLs.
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
      MEDIA: bindings.r2({ name: bucket }),
      FIREBASE_PROJECT_ID: bindings.text(projectId),
      ALLOWED_ORIGINS: bindings.text(origins),
    },
  },
})
