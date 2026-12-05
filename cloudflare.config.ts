import { defineConfig } from 'cf/config'

/**
 * The public site is an assets-only Worker: `cf deploy ./dist` uploads the
 * Astro build without a Worker entrypoint. Keep server-side code in the
 * independent media and publisher Workers.
 *
 * SITE_WORKER_DOMAINS="" and SITE_WORKER_WORKERS_DEV=true are useful for a
 * pre-cutover smoke test without touching the production DNS records.
 */
function hostnames(value: string | undefined): string[] {
  if (value === undefined) return ['northsideboy.dev', 'www.northsideboy.dev']
  return value
    .split(',')
    .map((host) => host.trim())
    .filter(Boolean)
}

export default defineConfig({
  worker: {
    name: process.env.SITE_WORKER_NAME?.trim() || 'northsideboy-portfolio-site',
    compatibilityDate: '2026-12-05',
    domains: hostnames(process.env.SITE_WORKER_DOMAINS),
    workersDev: process.env.SITE_WORKER_WORKERS_DEV === 'true',
    assets: {
      htmlHandling: 'force-trailing-slash',
      notFoundHandling: '404-page',
    },
  },
})
