#!/usr/bin/env node
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const src = path.join(root, 'src')

function walk(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(directory, entry.name)
    return entry.isDirectory() ? walk(full) : [full]
  })
}

function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:])\/\/.*$/gm, '$1')
}

const failures = []
const files = walk(src).filter((file) => /\.(astro|vue|ts)$/.test(file))

for (const file of files) {
  const source = stripComments(readFileSync(file, 'utf8'))
  const relative = path.relative(root, file)
  if (/\bv-html\b/.test(source)) failures.push(`${relative}: v-html is forbidden; render text or approved rich nodes`)
  if (file.endsWith('.astro') && relative !== 'src/layouts/Layout.astro' && /\bset:html\b/.test(source)) {
    failures.push(`${relative}: set:html is only allowed for serialized JSON-LD in Layout.astro`)
  }
  if (file.endsWith('.vue')) {
    const propMutation =
      /\bprops\.[A-Za-z0-9_]+(?:\.[A-Za-z0-9_]+)*\s*(?<![=!<>])=(?!=)|\bprops\.[A-Za-z0-9_]+\.(?:push|splice|pop|shift|unshift|sort|reverse)\(/
    if (propMutation.test(source)) {
      failures.push(`${relative}: Vue props are read-only; emit an update or use a model instead of mutating them (R-VUE-02)`)
    }
  }
  const isAdmin = relative.includes('components/admin/') || relative.includes('components/islands/admin/') || relative.includes('pages/admin/')
  if (!isAdmin && /\.vue$/.test(file) || (!isAdmin && relative.startsWith('src/composables/') && relative.endsWith('.ts'))) {
    for (const match of source.matchAll(/\bimport\s+(?!type\b)([\s\S]*?)\s+from\s+(['"])([^'"]+)\2/g)) {
      const specifier = match[3]
      if (specifier === 'firebase' || specifier.startsWith('firebase/') || specifier.startsWith('@/lib/firebase')) {
        failures.push(`${relative}: static Firebase import (${specifier}) is forbidden in SSR-rendered code; load it dynamically`)
      }
    }
  }
  if (relative.includes('components/admin/')) {
    if (/provide\(\s*['"]|inject\(\s*['"]/.test(source)) {
      failures.push(`${relative}: use typed InjectionKey symbols instead of string provide/inject keys`)
    }
  }
}

if (failures.length) {
  console.error('Convention check failed:')
  for (const failure of failures) console.error(`- ${failure}`)
  process.exit(1)
}
console.log(`Convention check passed (${files.length} source files).`)
