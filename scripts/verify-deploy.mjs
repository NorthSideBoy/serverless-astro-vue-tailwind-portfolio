import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { scanDist } from './release.mjs'

const SCRIPT_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const REQUIRED_FILES = [
  'index.html',
  '404.html',
  'robots.txt',
  'sitemap-index.xml',
  'sitemap-0.xml',
  'media-manifest.json',
  'publish-manifest.json',
  'admin/index.html',
  '_headers',
  '_redirects',
]
const TEST_HOSTS = ['fixture.example.test', 'portfolio.example.test']

function normalizedLines(text) {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

/** Parse a Cloudflare `_headers` file into route -> header lines. */
export function parseHeaderRules(text) {
  const rules = new Map()
  let current = null
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim()
    if (!line || line.startsWith('#')) continue
    if (/^\s/.test(rawLine)) {
      if (current) rules.get(current).push(line)
    } else {
      current = line
      rules.set(current, [])
    }
  }
  return rules
}

export function verifyDeploy({ root = SCRIPT_ROOT, env = process.env } = {}) {
  const dist = path.join(root, 'dist')
  const failures = []

  if (env.CONTENT_SOURCE === 'fixture') {
    failures.push('CONTENT_SOURCE=fixture must never be deployed')
  }

  for (const relative of REQUIRED_FILES) {
    if (!existsSync(path.join(dist, relative))) failures.push(`missing dist/${relative}`)
  }

  const publishManifest = path.join(dist, 'publish-manifest.json')
  if (existsSync(publishManifest)) {
    try {
      const manifest = JSON.parse(readFileSync(publishManifest, 'utf8'))
      if (typeof manifest?.fingerprint !== 'string' || !/^[a-f0-9]{64}$/.test(manifest.fingerprint)) {
        failures.push('dist/publish-manifest.json is missing a valid content fingerprint')
      }
    } catch {
      failures.push('dist/publish-manifest.json is not valid JSON')
    }
  }

  const redirectsSource = path.join(root, 'public', '_redirects')
  const redirectsDist = path.join(dist, '_redirects')
  if (existsSync(redirectsDist)) {
    const actual = new Set(normalizedLines(readFileSync(redirectsDist, 'utf8')))
    if (existsSync(redirectsSource)) {
      const expected = normalizedLines(readFileSync(redirectsSource, 'utf8'))
      for (const rule of expected) {
        if (!actual.has(rule)) failures.push(`dist/_redirects is missing: ${rule}`)
      }
    } else {
      failures.push('public/_redirects is missing; cannot verify redirect parity')
    }
  }

  const headersPath = path.join(dist, '_headers')
  if (existsSync(headersPath)) {
    const headerText = readFileSync(headersPath, 'utf8')
    const rules = parseHeaderRules(headerText)
    const block = (route) => (rules.get(route) ?? []).join('\n')
    const shared = block('/*')

    if (!headerText.includes('X-Robots-Tag: noindex')) {
      failures.push('dist/_headers is missing the admin noindex header')
    }
    if (!block('/_astro/*').includes('Cache-Control: public, max-age=31536000, immutable')) {
      failures.push('dist/_headers is missing immutable caching for hashed assets')
    }
    if (!block('/fonts/*').includes('Cache-Control: public, max-age=31536000, immutable')) {
      failures.push('dist/_headers is missing immutable caching for the admin seal font')
    }
    if (!block('/publish-manifest.json').includes('Cache-Control: no-store')) {
      failures.push('dist/_headers is missing no-store caching for /publish-manifest.json')
    }
    if (!block('/admin') && !block('/admin/*')) {
      failures.push('dist/_headers is missing the admin routes block')
    }
    for (const required of [
      'X-Content-Type-Options: nosniff',
      'X-Frame-Options: DENY',
      'Referrer-Policy: strict-origin-when-cross-origin',
    ]) {
      if (!shared.includes(required)) {
        failures.push(`dist/_headers is missing the global header: ${required}`)
      }
    }
    if (!headerText.includes('Content-Security-Policy-Report-Only')) {
      failures.push('dist/_headers is missing the admin CSP report-only header')
    }
  }

  const admin = path.join(dist, 'admin/index.html')
  if (existsSync(admin) && !readFileSync(admin, 'utf8').includes('noindex')) {
    failures.push('dist/admin/index.html is missing the noindex meta tag')
  }

  for (const file of ['robots.txt', 'sitemap-index.xml', 'sitemap-0.xml']) {
    const target = path.join(dist, file)
    if (!existsSync(target)) continue
    const contents = readFileSync(target, 'utf8')
    for (const marker of TEST_HOSTS) {
      if (contents.includes(marker)) failures.push(`dist/${file} contains the test host ${marker}`)
    }
  }

  const site = env.SITE_URL?.trim()
  if (site) {
    let origin
    try {
      origin = new URL(site).origin
    } catch {
      failures.push(`SITE_URL is not a valid URL: ${site}`)
    }
    if (origin && !origin.startsWith('https://')) failures.push(`SITE_URL must use HTTPS: ${site}`)
    const home = path.join(dist, 'index.html')
    if (origin && existsSync(home) && !readFileSync(home, 'utf8').includes(origin)) {
      failures.push(`dist/index.html does not reference the canonical origin ${origin}`)
    }
  }

  if (existsSync(dist)) failures.push(...scanDist(root))
  return failures
}

function main() {
  const failures = verifyDeploy()
  if (failures.length) {
    console.error('verify-deploy: refusing to deploy this build')
    for (const failure of failures) console.error(`- ${failure}`)
    process.exit(1)
  }
  console.log('verify-deploy: production build looks deployable')
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main()
}
