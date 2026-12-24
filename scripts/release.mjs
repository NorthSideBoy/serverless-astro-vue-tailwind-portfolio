#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const TASKS = [
  'verify',
  'verify:fixture',
  'verify:dist',
  'deploy:site',
  'deploy:media',
  'deploy:publisher',
  'deploy:analytics',
  'deploy:workers',
  'status',
]

function npmCommand() {
  return process.platform === 'win32' ? 'npm.cmd' : 'npm'
}

function workerSteps(worker, label) {
  const npm = npmCommand()
  return [
    {
      key: `check:${worker}`,
      label: `${label} type-check`,
      command: npm,
      args: ['run', 'check', '--prefix', `workers/${worker}`],
    },
    {
      key: `build:${worker}`,
      label: `${label} build`,
      command: npm,
      args: ['run', 'build', '--prefix', `workers/${worker}`],
    },
  ]
}

function verifyDistStep() {
  return {
    key: 'verify:dist',
    label: 'Deploy asset verification',
    command: process.execPath,
    args: ['--env-file-if-exists=.env', 'scripts/verify-deploy.mjs'],
  }
}

/**
 * Pure plan builder so tests and `--dry-run` can inspect every step without
 * credentials or executing anything.
 */
export function buildReleasePlan(task, env = process.env) {
  const npm = npmCommand()

  if (task === 'verify') {
    return [
      {
        key: 'lint',
        label: 'Engineering convention checks',
        command: npm,
        args: ['run', 'lint'],
      },
      {
        key: 'check',
        label: 'Astro and TypeScript diagnostics',
        command: npm,
        args: ['run', 'check'],
      },
      {
        key: 'test',
        label: 'Unit and contract tests',
        command: npm,
        args: ['test'],
      },
      {
        key: 'build:fixture',
        label: 'Deterministic fixture build',
        command: npm,
        args: ['run', 'build:fixture'],
      },
      ...workerSteps('media', 'Media Worker'),
      ...workerSteps('publisher', 'Publisher Worker'),
      ...workerSteps('analytics', 'Analytics Worker'),
      {
        key: 'audit',
        label: 'Dependency audit (report only)',
        command: npm,
        args: ['audit', '--omit=dev', '--audit-level=high'],
        allowFailure: true,
      },
      {
        key: 'scan-dist',
        label: 'Scan dist/ for source maps, credential-like files and the public HTML contract',
        internal: 'scanDist',
      },
    ]
  }

  if (task === 'verify:fixture') {
    return [{
      key: 'scan-dist',
      label: 'Fixture dist file scan and public HTML contract',
      internal: 'scanDist',
    }]
  }

  if (task === 'verify:dist') {
    return [verifyDistStep()]
  }

  if (task === 'deploy:site') {
    if (env.CONTENT_SOURCE === 'fixture') {
      throw new Error('Refusing to deploy: CONTENT_SOURCE=fixture builds must never be published.')
    }
    return [
      {
        key: 'lint',
        label: 'Engineering convention checks',
        command: npm,
        args: ['run', 'lint'],
      },
      {
        key: 'check',
        label: 'Astro and TypeScript diagnostics',
        command: npm,
        args: ['run', 'check'],
      },
      {
        key: 'test',
        label: 'Unit and contract tests',
        command: npm,
        args: ['test'],
      },
      {
        key: 'build',
        label: 'Production static build',
        command: npm,
        args: ['run', 'build'],
      },
      verifyDistStep(),
      {
        key: 'deploy:site',
        label: 'Deploy static site Worker',
        command: process.execPath,
        args: ['--env-file-if-exists=.env', './node_modules/.bin/cf', 'deploy', './dist'],
      },
    ]
  }

  if (task === 'deploy:media') {
    return [
      ...workerSteps('media', 'Media Worker'),
      {
        key: 'deploy:media',
        label: 'Deploy Media Worker',
        command: npm,
        args: ['run', 'deploy', '--prefix', 'workers/media'],
      },
    ]
  }

  if (task === 'deploy:publisher') {
    return [
      ...workerSteps('publisher', 'Publisher Worker'),
      {
        key: 'deploy:publisher',
        label: 'Deploy Publisher Worker',
        command: npm,
        args: ['run', 'deploy', '--prefix', 'workers/publisher'],
      },
    ]
  }

  if (task === 'deploy:analytics') {
    return [
      ...workerSteps('analytics', 'Analytics Worker'),
      {
        key: 'deploy:analytics',
        label: 'Deploy Analytics Worker',
        command: npm,
        args: ['run', 'deploy', '--prefix', 'workers/analytics'],
      },
    ]
  }

  if (task === 'deploy:workers') {
    return [
      ...workerSteps('media', 'Media Worker'),
      ...workerSteps('publisher', 'Publisher Worker'),
      ...workerSteps('analytics', 'Analytics Worker'),
      {
        key: 'deploy:media',
        label: 'Deploy Media Worker',
        command: npm,
        args: ['run', 'deploy', '--prefix', 'workers/media'],
      },
      {
        key: 'deploy:publisher',
        label: 'Deploy Publisher Worker',
        command: npm,
        args: ['run', 'deploy', '--prefix', 'workers/publisher'],
      },
      {
        key: 'deploy:analytics',
        label: 'Deploy Analytics Worker',
        command: npm,
        args: ['run', 'deploy', '--prefix', 'workers/analytics'],
      },
    ]
  }

  if (task === 'status') {
    return [
      {
        key: 'status-live',
        label: 'Live header, cache and publisher health checks',
        internal: 'liveStatus',
      },
    ]
  }

  throw new Error(`Unknown release task: ${task}. Expected one of: ${TASKS.join(', ')}.`)
}

function walkFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const target = path.join(directory, entry.name)
    return entry.isDirectory() ? walkFiles(target) : [target]
  })
}

// Public home section anchors every production build must keep in its
// initial HTML. The private /admin/ application is excluded from this
// contract (R-AUTH-05).
const PUBLIC_HOME_ANCHORS = [
  'top',
  'about',
  'services',
  'skills',
  'stack',
  'ai',
  'experience',
  'projects',
  'education',
  'certifications',
  'blog',
  'contact',
]

const ASTRO_ISLAND_TAG = /<astro-island\b(?:[^>"']|"[^"]*"|'[^']*')*>/g

export function scanPublicHtml(root = ROOT) {
  const dist = path.join(root, 'dist')
  if (!existsSync(dist)) return ['dist/ does not exist; run the build first']

  const issues = []
  const home = path.join(dist, 'index.html')
  if (!existsSync(home)) {
    issues.push('dist/index.html does not exist; cannot verify the public HTML contract')
  } else {
    const html = readFileSync(home, 'utf8')
    for (const anchor of PUBLIC_HOME_ANCHORS) {
      if (!html.includes(`id="${anchor}"`)) {
        issues.push(`dist/index.html is missing the public section anchor #${anchor}`)
      }
    }
  }

  for (const file of walkFiles(dist)) {
    if (!file.endsWith('.html')) continue
    const relative = path.relative(dist, file)
    if (relative.split(path.sep)[0] === 'admin') continue
    const html = readFileSync(file, 'utf8')
    if (html.includes('client="only"')) {
      issues.push(`dist/${relative} uses client:only for public content`)
    }
    for (const [tag] of html.matchAll(ASTRO_ISLAND_TAG)) {
      // Ignore quoted attribute values so a prop value cannot satisfy the
      // server-rendered fallback attribute check.
      const attributes = tag.replace(/"[^"]*"|'[^']*'/g, '""')
      if (!/\sssr(?=[\s>])/.test(attributes)) {
        issues.push(`dist/${relative} renders an astro-island without server-rendered HTML`)
      }
    }
  }
  return issues
}

export function scanDist(root = ROOT) {
  const dist = path.join(root, 'dist')
  if (!existsSync(dist)) return ['dist/ does not exist; run the build first']

  const issues = []
  for (const file of walkFiles(dist)) {
    const relative = path.relative(root, file)
    const name = path.basename(file).toLowerCase()
    if (name.endsWith('.map')) {
      issues.push(`dist contains an exposed source map: ${relative}`)
    }
    if (
      name === '.env'
      || name.startsWith('.env.')
      || name.endsWith('.pem')
      || name.endsWith('.key')
      || name.includes('service-account')
      || name.includes('credentials')
    ) {
      issues.push(`dist contains a credential-like file: ${relative}`)
    }
  }
  issues.push(...scanPublicHtml(root))
  return issues
}

export function evaluateSecurityHeaders(headers) {
  const read = (name) => (headers.get(name) ?? '').toLowerCase()
  const failures = []
  const warnings = []

  if (!read('x-content-type-options').includes('nosniff')) {
    failures.push('missing X-Content-Type-Options: nosniff')
  }
  if (!read('referrer-policy')) failures.push('missing Referrer-Policy')
  if (!read('permissions-policy')) failures.push('missing Permissions-Policy')
  if (!read('strict-transport-security')) {
    warnings.push('missing Strict-Transport-Security (HSTS)')
  }
  return { failures, warnings }
}

async function liveStatus(env, fetchImpl = fetch) {
  const siteUrl = env.SITE_URL?.trim()
  if (!siteUrl) throw new Error('SITE_URL is required for status checks.')
  let origin
  try {
    origin = new URL(siteUrl).origin
  } catch {
    throw new Error(`SITE_URL is not a valid URL: ${siteUrl}`)
  }
  if (!origin.startsWith('https://')) {
    throw new Error(`SITE_URL must use HTTPS: ${siteUrl}`)
  }

  const failures = []
  const warnings = []

  const home = await fetchImpl(`${origin}/`, { headers: { accept: 'text/html' } })
  if (!home.ok) failures.push(`GET / returned ${home.status}`)
  const homeHeaders = evaluateSecurityHeaders(home.headers)
  failures.push(...homeHeaders.failures)
  warnings.push(...homeHeaders.warnings)

  const html = await home.text()
  const asset = html.match(/\/_astro\/[A-Za-z0-9._-]+\.(?:js|css)/)?.[0]
  if (!asset) {
    warnings.push('could not find a hashed /_astro/ asset in the home HTML to verify immutable caching')
  } else {
    const assetResponse = await fetchImpl(`${origin}${asset}`, { method: 'HEAD' })
    const cache = (assetResponse.headers.get('cache-control') ?? '').toLowerCase()
    if (!assetResponse.ok) {
      failures.push(`HEAD ${asset} returned ${assetResponse.status}`)
    } else if (!cache.includes('immutable') || !cache.includes('max-age=31536000')) {
      failures.push(`${asset} is not served with one-year immutable caching: "${cache}"`)
    }
  }

  const admin = await fetchImpl(`${origin}/admin/`, { headers: { accept: 'text/html' } })
  if (!admin.ok) failures.push(`GET /admin/ returned ${admin.status}`)
  const robots = (admin.headers.get('x-robots-tag') ?? '').toLowerCase()
  if (!robots.includes('noindex')) failures.push('/admin/ is missing X-Robots-Tag: noindex')
  const enforcing = admin.headers.get('content-security-policy')
  const reportOnly = admin.headers.get('content-security-policy-report-only')
  if (!enforcing && !reportOnly) {
    failures.push('/admin/ is missing a Content-Security-Policy (enforced or report-only)')
  } else if (!enforcing) {
    warnings.push('/admin/ CSP is still report-only; promote it after a clean real sign-in/upload/publish run')
  }

  const publisherUrl = env.PUBLIC_PUBLISHER_API_URL?.trim()
  if (!publisherUrl) {
    warnings.push('PUBLIC_PUBLISHER_API_URL is not set; skipped publisher /health')
  } else {
    const healthUrl = new URL('/health', publisherUrl)
    const response = await fetchImpl(healthUrl, { headers: { accept: 'application/json' } })
    if (!response.ok) {
      failures.push(`GET ${healthUrl.pathname} returned ${response.status}`)
    } else {
      const body = await response.json().catch(() => null)
      if (!body || body.ok !== true) failures.push('publisher /health did not report ok: true')
    }
  }

  const analyticsUrl = env.PUBLIC_ANALYTICS_API_URL?.trim()
  if (!analyticsUrl) {
    warnings.push('PUBLIC_ANALYTICS_API_URL is not set; skipped analytics /health')
  } else {
    const healthUrl = new URL('/health', analyticsUrl)
    const response = await fetchImpl(healthUrl, { headers: { accept: 'application/json' } })
    if (!response.ok) {
      failures.push(`GET ${healthUrl.pathname} returned ${response.status}`)
    } else {
      const body = await response.json().catch(() => null)
      if (!body || body.ok !== true) failures.push('analytics /health did not report ok: true')
    }
  }

  for (const warning of warnings) console.warn(`! ${warning}`)
  for (const failure of failures) console.error(`✗ ${failure}`)
  if (!failures.length) {
    console.log(`✓ live checks passed for ${origin}${warnings.length ? ` (${warnings.length} warning(s))` : ''}`)
  }
  return failures.length === 0
}

function executeStep(step) {
  console.log(`\n▶ ${step.label}`)
  if (step.internal === 'scanDist') {
    const issues = scanDist()
    if (issues.length) {
      for (const issue of issues) console.error(`✗ ${issue}`)
      return false
    }
    console.log('✓ dist/ passes the file scan and the public HTML contract')
    return true
  }
  if (step.internal) {
    throw new Error(`Unknown internal release step: ${step.internal}`)
  }

  console.log(`$ ${step.command} ${step.args.join(' ')}`)
  const result = spawnSync(step.command, step.args, {
    cwd: ROOT,
    stdio: 'inherit',
    env: process.env,
  })
  if (result.status !== 0) {
    if (step.allowFailure) {
      console.warn(`! ${step.label} reported issues (non-blocking)`)
      return true
    }
    console.error(`✗ ${step.label} failed`)
    return false
  }
  return true
}

function printPlan(task) {
  console.log(`\nRelease plan: ${task}`)
  try {
    const plan = buildReleasePlan(task, process.env)
    plan.forEach((step, index) => {
      const detail = step.internal
        ? `[internal] ${step.internal}`
        : `$ ${step.command} ${step.args.join(' ')}${step.allowFailure ? ' (non-blocking)' : ''}`
      console.log(`${index + 1}. ${step.label} — ${detail}`)
    })
  } catch (cause) {
    console.log(`✗ blocked — ${cause instanceof Error ? cause.message : String(cause)}`)
  }
}

async function main(argv) {
  const dryRun = argv.includes('--dry-run')
  const task = argv.find((arg) => !arg.startsWith('--'))

  if (dryRun) {
    if (task && !TASKS.includes(task)) {
      console.error(`Usage: node scripts/release.mjs [--dry-run [task]] <task>`)
      console.error(`Tasks: ${TASKS.join(', ')}`)
      return 2
    }
    for (const name of task ? [task] : TASKS) printPlan(name)
    return 0
  }

  if (!task || !TASKS.includes(task)) {
    console.error(`Usage: node scripts/release.mjs [--dry-run [task]] <task>`)
    console.error(`Tasks: ${TASKS.join(', ')}`)
    return 2
  }

  if (task === 'status') {
    return (await liveStatus(process.env)) ? 0 : 1
  }

  let plan
  try {
    plan = buildReleasePlan(task, process.env)
  } catch (cause) {
    console.error(`✗ ${cause instanceof Error ? cause.message : String(cause)}`)
    return 1
  }

  for (const step of plan) {
    if (!executeStep(step)) return 1
  }
  console.log(`\n✓ ${task} completed`)
  return 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  process.exitCode = await main(process.argv.slice(2))
}
