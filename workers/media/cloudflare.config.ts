import { bindings, defineConfig } from 'cf/config'

// This Worker is deployed separately from the static Astro site. Never bind
// the R2 bucket to public pages or ship a storage credential to the browser.
const bucket = process.env.R2_BUCKET
const projectId = process.env.PUBLIC_FIREBASE_PROJECT_ID
const origins = process.env.ADMIN_MEDIA_ALLOWED_ORIGINS

if (!bucket || !projectId || !origins) {
  throw new Error('Set R2_BUCKET, PUBLIC_FIREBASE_PROJECT_ID and ADMIN_MEDIA_ALLOWED_ORIGINS before deploying the media Worker.')
}

export default defineConfig({
  worker: {
    name: 'portfolio-admin-media',
    entrypoint: './index.ts',
    compatibilityDate: '2026-12-04',
    // Cloudflare creates the proxied DNS record and an advanced certificate
    // for this exact hostname, including multi-level subdomains.
    domains: ['admin-media.northsideboy.dev'],
    env: {
      MEDIA: bindings.r2({ name: bucket }),
      FIREBASE_PROJECT_ID: bindings.text(projectId),
      ALLOWED_ORIGINS: bindings.text(origins),
    },
  },
})
