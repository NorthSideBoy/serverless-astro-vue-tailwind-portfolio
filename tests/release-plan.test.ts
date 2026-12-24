import { describe, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  buildReleasePlan,
  evaluateSecurityHeaders,
  scanDist,
  scanPublicHtml,
} from '../scripts/release.mjs'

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

function homeHtml(extra = '') {
  const anchors = PUBLIC_HOME_ANCHORS.map((id) => `<section id="${id}"></section>`).join('')
  return `<!doctype html><html><body>${anchors}<astro-island client="load" ssr></astro-island>${extra}</body></html>`
}

function withDist(files: Record<string, string>, run: (root: string) => void) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'portfolio-scan-'))
  try {
    for (const [relative, content] of Object.entries(files)) {
      const target = path.join(root, 'dist', relative)
      mkdirSync(path.dirname(target), { recursive: true })
      writeFileSync(target, content)
    }
    run(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

describe('release plan', () => {
  it('verifies the site, all Workers, dependencies and the dist scan in order', () => {
    const plan = buildReleasePlan('verify', {})
    expect(plan.map((step) => step.key)).toEqual([
      'lint',
      'check',
      'test',
      'build:fixture',
      'check:media',
      'build:media',
      'check:publisher',
      'build:publisher',
      'check:analytics',
      'build:analytics',
      'audit',
      'scan-dist',
    ])
    expect(plan.find((step) => step.key === 'audit')).toHaveProperty('allowFailure', true)
  })

  it('verifies the dist artifact through the deploy checker', () => {
    const plan = buildReleasePlan('verify:dist', {})
    expect(plan.map((step) => step.key)).toEqual(['verify:dist'])
    expect(plan[0].args).toContain('scripts/verify-deploy.mjs')
  })

  it('checks and builds every Worker before deploying any of them', () => {
    const plan = buildReleasePlan('deploy:workers', {})
    const keys = plan.map((step) => step.key)
    expect(keys).toEqual([
      'check:media',
      'build:media',
      'check:publisher',
      'build:publisher',
      'check:analytics',
      'build:analytics',
      'deploy:media',
      'deploy:publisher',
      'deploy:analytics',
    ])
    expect(keys.indexOf('build:analytics')).toBeLessThan(keys.indexOf('deploy:media'))
  })

  it('lets each Worker be verified, built and deployed on its own', () => {
    expect(buildReleasePlan('deploy:media', {}).map((step) => step.key)).toEqual([
      'check:media',
      'build:media',
      'deploy:media',
    ])
    expect(buildReleasePlan('deploy:publisher', {}).map((step) => step.key)).toEqual([
      'check:publisher',
      'build:publisher',
      'deploy:publisher',
    ])
    expect(buildReleasePlan('deploy:analytics', {}).map((step) => step.key)).toEqual([
      'check:analytics',
      'build:analytics',
      'deploy:analytics',
    ])
  })

  it('refuses to deploy a fixture build and uploads dist without recursing', () => {
    expect(() => buildReleasePlan('deploy:site', { CONTENT_SOURCE: 'fixture' }))
      .toThrow('CONTENT_SOURCE=fixture')
    const plan = buildReleasePlan('deploy:site', {})
    expect(plan.map((step) => step.key)).toEqual([
      'lint',
      'check',
      'test',
      'build',
      'verify:dist',
      'deploy:site',
    ])
    const deploy = plan.find((step) => step.key === 'deploy:site')
    expect(deploy?.args).toEqual([
      '--env-file-if-exists=.env',
      './node_modules/.bin/cf',
      'deploy',
      './dist',
    ])
  })

  it('contains no destructive commands in a dry-run plan', () => {
    for (const task of [
      'verify',
      'verify:dist',
      'deploy:workers',
      'deploy:site',
      'deploy:media',
      'deploy:publisher',
      'deploy:analytics',
      'status',
    ]) {
      const plan = buildReleasePlan(task, {})
      for (const step of plan) {
        const command = step.command ? [step.command, ...step.args].join(' ') : ''
        expect(command).not.toMatch(/\brm\b|\bdelete\b/)
      }
    }
  })

  it('reports missing security headers and warns only about HSTS', () => {
    const headers = new Headers({
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'strict-origin-when-cross-origin',
      'permissions-policy': 'camera=()',
    })
    const report = evaluateSecurityHeaders(headers)
    expect(report.failures).toEqual([])
    expect(report.warnings).toEqual(['missing Strict-Transport-Security (HSTS)'])

    const missing = evaluateSecurityHeaders(new Headers())
    expect(missing.failures).toEqual([
      'missing X-Content-Type-Options: nosniff',
      'missing Referrer-Policy',
      'missing Permissions-Policy',
    ])
  })

  it('fails the dist scan when no fixture build exists', () => {
    const missing = mkdtempSync(path.join(os.tmpdir(), 'portfolio-missing-'))
    try {
      expect(scanDist(missing).join('\n')).toContain('dist/ does not exist')
    } finally {
      rmSync(missing, { recursive: true, force: true })
    }
  })

  it('builds a dry-run plan for scanning the fixture dist', () => {
    const plan = buildReleasePlan('verify:fixture', {})
    expect(plan).toEqual([{
      key: 'scan-dist',
      label: 'Fixture dist file scan and public HTML contract',
      internal: 'scanDist',
    }])
  })

  it('verifies the public HTML contract and leaves /admin/ out of it', () => {
    withDist(
      {
        'index.html': homeHtml(),
        'blog/index.html': '<html><body><astro-island client="idle" ssr></astro-island></body></html>',
        'admin/index.html': '<html><body><astro-island client="only"></astro-island></body></html>',
      },
      (root) => {
        expect(scanPublicHtml(root)).toEqual([])
        expect(scanDist(root)).toEqual([])
      },
    )
  })

  it('flags client:only and islands without server-rendered HTML outside /admin/', () => {
    withDist(
      {
        'index.html': homeHtml(
          '<astro-island client="only"></astro-island>' +
            '<astro-island client="idle" props="{&quot;note&quot;:[0,&quot;ssr&quot;]}"></astro-island>',
        ),
      },
      (root) => {
        const issues = scanPublicHtml(root)
        expect(issues).toContain('dist/index.html uses client:only for public content')
        expect(issues).toContain(
          'dist/index.html renders an astro-island without server-rendered HTML',
        )
        expect(scanDist(root).join('\n')).toContain('uses client:only for public content')
      },
    )
  })

  it('flags a home build without its public section anchors', () => {
    withDist({ 'index.html': '<html><body><main id="main"></main></body></html>' }, (root) => {
      const issues = scanPublicHtml(root)
      expect(issues).toContain('dist/index.html is missing the public section anchor #projects')
      expect(scanDist(root).join('\n')).toContain('is missing the public section anchor')
    })
  })
})
