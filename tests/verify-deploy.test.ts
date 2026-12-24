import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { parseHeaderRules, verifyDeploy } from '../scripts/verify-deploy.mjs'

const anchors = [
  'top', 'about', 'services', 'skills', 'stack', 'ai', 'experience', 'projects',
  'education', 'certifications', 'blog', 'contact',
].map((id) => `<section id="${id}"></section>`).join('')

const sourceRedirects = `/projects /proyectos/ 301
/projects/ /proyectos/ 301
/en/proyectos /en/projects/ 301
/en/proyectos/ /en/projects/ 301
/en/resenas /en/reviews/ 301
/en/resenas/ /en/reviews/ 301
/en/resenas/panel /en/reviews/panel/ 301
/en/resenas/panel/ /en/reviews/panel/ 301
`

const headers = `/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin

/_astro/*
  Cache-Control: public, max-age=31536000, immutable

/fonts/*
  Cache-Control: public, max-age=31536000, immutable

/admin
/admin/*
  X-Robots-Tag: noindex, nofollow, noarchive
  Content-Security-Policy-Report-Only: default-src 'self'

/publish-manifest.json
  X-Robots-Tag: noindex
  Cache-Control: no-store
`

function withFixture(run: (root: string) => void) {
  const root = mkdtempSync(path.join(os.tmpdir(), 'portfolio-deploy-'))
  try {
    const files: Record<string, string> = {
      'dist/index.html': `<!doctype html><html><body>${anchors}<astro-island ssr></astro-island></body></html>`,
      'dist/404.html': '<!doctype html><html><body>not found</body></html>',
      'dist/robots.txt': 'User-agent: *\nAllow: /',
      'dist/sitemap-index.xml': '<sitemapindex></sitemapindex>',
      'dist/sitemap-0.xml': '<urlset></urlset>',
      'dist/media-manifest.json': '[]',
      'dist/publish-manifest.json': JSON.stringify({
        fingerprint: 'a'.repeat(64),
        generatedAt: '2026-12-15T10:00:00.000Z',
      }),
      'dist/admin/index.html': '<!doctype html><meta name="robots" content="noindex">',
      'dist/_headers': headers,
      'dist/_redirects': sourceRedirects,
      'public/_redirects': sourceRedirects,
    }
    for (const [relative, content] of Object.entries(files)) {
      const target = path.join(root, relative)
      mkdirSync(path.dirname(target), { recursive: true })
      writeFileSync(target, content)
    }
    run(root)
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
}

describe('deploy verification', () => {
  it('accepts a coherent production dist fixture', () => {
    withFixture((root) => {
      expect(verifyDeploy({ root, env: {} })).toEqual([])
    })
  })

  it('flags redirect drift, missing header blocks and fixture builds', () => {
    withFixture((root) => {
      writeFileSync(path.join(root, 'dist/_redirects'), '/projects /proyectos/ 301\n')
      writeFileSync(path.join(root, 'dist/_headers'), headers.replace('/_astro/*', '/assets/*'))
      const failures = verifyDeploy({ root, env: { CONTENT_SOURCE: 'fixture' } })
      expect(failures.join('\n')).toContain('CONTENT_SOURCE=fixture')
      expect(failures.join('\n')).toContain('dist/_redirects is missing: /projects/ /proyectos/ 301')
      expect(failures.join('\n')).toContain('immutable caching for hashed assets')
    })
  })

  it('requires a valid publish manifest with no-store caching', () => {
    withFixture((root) => {
      writeFileSync(path.join(root, 'dist/publish-manifest.json'), JSON.stringify({ fingerprint: 'invalid' }))
      writeFileSync(path.join(root, 'dist/_headers'), headers.replace('  Cache-Control: no-store\n', ''))
      const failures = verifyDeploy({ root, env: {} }).join('\n')
      expect(failures).toContain('valid content fingerprint')
      expect(failures).toContain('no-store caching for /publish-manifest.json')
    })
  })

  it('parses headers per route so directives cannot satisfy another route', () => {
    const parsed = parseHeaderRules(headers)
    expect(parsed.get('/_astro/*')).toEqual([
      'Cache-Control: public, max-age=31536000, immutable',
    ])
    expect(parsed.get('/*')).toContain('X-Frame-Options: DENY')
    expect(parsed.get('/fonts/*')).not.toContain('X-Frame-Options: DENY')
  })
})
