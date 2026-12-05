import { existsSync, readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'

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
}

if (failures.length) {
  console.error('verify-deploy: refusing to deploy this build')
  for (const failure of failures) console.error(`- ${failure}`)
  process.exit(1)
}

console.log('verify-deploy: production build looks deployable')
