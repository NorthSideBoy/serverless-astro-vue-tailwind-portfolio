import { describe, expect, it } from 'vitest'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.resolve(here, '..')

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.name === 'node_modules') return []
    const full = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

function markdownFiles(): string[] {
  return [
    path.join(root, 'README.md'),
    path.join(root, 'PRODUCT.md'),
    path.join(root, 'DESIGN.md'),
    ...walk(path.join(root, 'docs')),
    path.join(root, 'src/components/README.md'),
    ...walk(path.join(root, 'workers')).filter((file) => path.basename(file) === 'README.md'),
  ].filter((file) => fs.existsSync(file))
}

function stripFences(source: string): string {
  return source.replace(/^```[\s\S]*?^```/gm, '')
}

function relativeLinks(source: string): string[] {
  const links: string[] = []
  for (const match of stripFences(source).matchAll(/\[[^\]]*\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g)) {
    const target = match[1]
    if (/^(?:https?:|mailto:|#)/.test(target)) continue
    links.push(target)
  }
  return links
}

describe('documentation links', () => {
  it('resolves every relative Markdown link to an existing file', () => {
    const broken: string[] = []
    for (const file of markdownFiles()) {
      const source = fs.readFileSync(file, 'utf8')
      for (const target of relativeLinks(source)) {
        const clean = decodeURIComponent(target.split('#')[0]!.split('?')[0]!)
        if (!clean) continue
        const resolved = path.resolve(path.dirname(file), clean)
        if (!fs.existsSync(resolved)) {
          broken.push(`${path.relative(root, file)} -> ${target}`)
        }
      }
    }
    expect(broken).toEqual([])
  })

  it('indexes every operations runbook from docs/README.md', () => {
    const index = fs.readFileSync(path.join(root, 'docs/README.md'), 'utf8')
    const opsFiles = fs.readdirSync(path.join(root, 'docs/ops'))
      .filter((name) => name.endsWith('.md'))
      .sort()
    expect(opsFiles.length).toBeGreaterThanOrEqual(6)
    for (const name of opsFiles) {
      expect(index).toContain(`ops/${name}`)
    }
  })
})
