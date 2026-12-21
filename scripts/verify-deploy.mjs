import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { scanPublicHtml } from './release.mjs'

const root = process.cwd()
const dist = path.join(root, 'dist')
const failures = []

function requireFile(relative) {
  const file = path.join(dist, relative)
  if (!existsSync(file)) failures.push(`missing dist/${relative}`)
  return file
}

if (process.env.CONTENT_SOURCE === 'fixture') {
  failures.push('CONTENT_SOURCE=fixture must never be deployed')
}

const required = [
  'index.html',
  '404.html',
  'robots.txt',
  'sitemap-index.xml',
  'sitemap-0.xml',
  'media-manifest.json',
  'admin/index.html',
  '_headers',
  '_redirects',
]
for (const file of required) requireFile(file)

const redirects = path.join(dist, '_redirects')
if (existsSync(redirects)) {
  const rules = new Set(
    readFileSync(redirects, 'utf8')
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean),
  )
  for (const rule of [
    '/projects /proyectos/ 301',
    '/projects/ /proyectos/ 301',
    '/en/proyectos /en/projects/ 301',
    '/en/proyectos/ /en/projects/ 301',
    '/en/resenas /en/reviews/ 301',
    '/en/resenas/ /en/reviews/ 301',
    '/en/resenas/panel /en/reviews/panel/ 301',
    '/en/resenas/panel/ /en/reviews/panel/ 301',
  ]) {
    if (!rules.has(rule)) failures.push(`dist/_redirects is missing: ${rule}`)
  }
}

const headers = path.join(dist, '_headers')
if (existsSync(headers)) {
  const headerText = readFileSync(headers, 'utf8')
  if (!headerText.includes('X-Robots-Tag: noindex')) {
    failures.push('dist/_headers is missing the admin noindex header')
  }
  if (!headerText.includes('/_astro/*') || !headerText.includes('Cache-Control: public, max-age=31536000, immutable')) {
    failures.push('dist/_headers is missing immutable caching for hashed assets')
  }
  if (!headerText.includes('/fonts/*')) {
    failures.push('dist/_headers is missing immutable caching for the admin seal font')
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
  for (const marker of ['fixture.example.test', 'portfolio.example.test']) {
    if (contents.includes(marker)) failures.push(`dist/${file} contains the test host ${marker}`)
  }
}

const site = process.env.SITE_URL?.trim()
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

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(target) : [target]
  })
}

if (existsSync(dist)) {
  for (const file of walk(dist)) {
    const name = path.basename(file).toLowerCase()
    if (name.endsWith('.map')) {
      failures.push(`dist contains an exposed source map: ${path.relative(dist, file)}`)
    }
    if (
      name === '.env'
      || name.startsWith('.env.')
      || name.endsWith('.pem')
      || name.endsWith('.key')
      || name.includes('service-account')
      || name.includes('credentials')
    ) {
      failures.push(`dist contains a credential-like file: ${path.relative(dist, file)}`)
    }
  }
  failures.push(...scanPublicHtml(root))
}

if (failures.length) {
  console.error('verify-deploy: refusing to deploy this build')
  for (const failure of failures) console.error(`- ${failure}`)
  process.exit(1)
}

console.log('verify-deploy: production build looks deployable')
