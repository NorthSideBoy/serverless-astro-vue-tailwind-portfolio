import { describe, expect, it } from 'vitest'
import {
  buildReleasePlan,
  evaluateSecurityHeaders,
  scanDist,
} from '../scripts/release.mjs'

describe('release plan', () => {
  it('verifies the site, both Workers, dependencies and the dist scan in order', () => {
    const plan = buildReleasePlan('verify', {})
    expect(plan.map((step) => step.key)).toEqual([
      'check',
      'test',
      'build:fixture',
      'check:media',
      'build:media',
      'check:publisher',
      'build:publisher',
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

  it('checks and builds both Workers before deploying either of them', () => {
    const plan = buildReleasePlan('deploy:workers', {})
    const keys = plan.map((step) => step.key)
    expect(keys).toEqual([
      'check:media',
      'build:media',
      'check:publisher',
      'build:publisher',
      'deploy:media',
      'deploy:publisher',
    ])
    expect(keys.indexOf('build:publisher')).toBeLessThan(keys.indexOf('deploy:media'))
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
  })

  it('refuses to deploy a fixture build and uploads dist without recursing', () => {
    expect(() => buildReleasePlan('deploy:site', { CONTENT_SOURCE: 'fixture' }))
      .toThrow('CONTENT_SOURCE=fixture')
    const plan = buildReleasePlan('deploy:site', {})
    expect(plan.map((step) => step.key)).toEqual([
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
    expect(scanDist('/tmp/opencode/does-not-exist').join('\n')).toContain('dist/ does not exist')
  })
})
