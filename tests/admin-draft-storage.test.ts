import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { computed, reactive } from 'vue'
import { clearDraft, clearAllDrafts, draftDiffers, readDraft, writeDraft } from '../src/components/admin/lib/draftStorage'
import {
  clearArticleHistory,
  readArticleHistory,
  recordArticleHistory,
} from '../src/components/admin/lib/articleHistory'
import { canonicalInlineNodes, sameInlineNodes } from '../src/components/admin/lib/inlineNodes'
import { normalizeDraft } from '../src/components/admin/lib/factories'
import { stableStringify } from '../src/components/admin/lib/shared'

class MemoryStorage {
  private map = new Map<string, string>()

  get length() {
    return this.map.size
  }

  key(index: number) {
    return [...this.map.keys()][index] ?? null
  }

  getItem(key: string) {
    return this.map.get(key) ?? null
  }

  setItem(key: string, value: string) {
    this.map.set(key, String(value))
  }

  removeItem(key: string) {
    this.map.delete(key)
  }

  clear() {
    this.map.clear()
  }
}

let storage: MemoryStorage

beforeEach(() => {
  storage = new MemoryStorage()
  vi.stubGlobal('localStorage', storage)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('local draft storage', () => {
  const draftKey = 'sl-admin-draft:v1:projects:11111111-1111-4111-8111-111111111111'

  it('round-trips a draft with its server base timestamp', () => {
    const id = '11111111-1111-4111-8111-111111111111'
    expect(writeDraft('projects', id, { id, title: { es: 'Hola', en: 'Hello' } }, '2026-12-20T10:00:00.000Z')).toBe(true)
    const stored = readDraft('projects', id)
    expect(stored?.data).toEqual({ id, title: { es: 'Hola', en: 'Hello' } })
    expect(stored?.baseUpdatedAt).toBe('2026-12-20T10:00:00.000Z')
  })

  it('discards corrupt payloads and drafts for another record', () => {
    const id = '11111111-1111-4111-8111-111111111111'
    storage.setItem(draftKey, JSON.stringify({ version: 1, savedAt: 1, data: [] }))
    expect(readDraft('projects', id)).toBeNull()
    expect(storage.getItem(draftKey)).toBeNull()

    storage.setItem(draftKey, JSON.stringify({
      version: 1,
      savedAt: 1,
      data: { id: '22222222-2222-4222-8222-222222222222' },
    }))
    expect(readDraft('projects', id)).toBeNull()
    expect(storage.getItem(draftKey)).toBeNull()

    storage.setItem(draftKey, '{broken')
    expect(readDraft('projects', id)).toBeNull()
    expect(storage.getItem(draftKey)).toBeNull()
  })

  it('accepts creation drafts under the shared new key', () => {
    expect(writeDraft('articles', '', { id: 'new-id', status: 'draft' })).toBe(true)
    expect(readDraft('articles', '')?.data.id).toBe('new-id')
  })

  it('limits drafts by UTF-8 byte size', () => {
    const id = '11111111-1111-4111-8111-111111111111'
    expect(writeDraft('projects', id, { id, blob: 'é'.repeat(800_000) })).toBe(false)
    expect(storage.getItem(draftKey)).toBeNull()
  })

  it('compares drafts semantically, regardless of key order', () => {
    const draft = readDraft('projects', '') ?? {
      version: 1 as const,
      savedAt: 1,
      data: { b: 2, a: { y: 1, x: 2 } },
    }
    expect(draftDiffers(draft, { a: { x: 2, y: 1 }, b: 2 })).toBe(false)
    expect(draftDiffers(draft, { a: { x: 2, y: 1 }, b: 3 })).toBe(true)
    expect(draftDiffers(null, {})).toBe(false)
  })

  it('clears only editorial draft keys', () => {
    storage.setItem('sl-admin-draft:v1:projects:a', '{}')
    storage.setItem('sl-admin-draft:v1:articles:new', '{}')
    storage.setItem('sl-admin-read-messages', '["m1"]')
    storage.setItem('sl-admin-article-history:v1:a', '[]')
    storage.setItem('sl-theme', 'dark')

    expect(clearAllDrafts()).toBe(2)
    expect(storage.getItem('sl-admin-draft:v1:projects:a')).toBeNull()
    expect(storage.getItem('sl-admin-read-messages')).toBe('["m1"]')
    expect(storage.getItem('sl-admin-article-history:v1:a')).toBe('[]')
    expect(storage.getItem('sl-theme')).toBe('dark')
  })

  it('ignores a missing or empty draft when clearing', () => {
    clearDraft('projects', 'missing')
    expect(storage.length).toBe(0)
  })
})

describe('article version history', () => {
  const id = '11111111-1111-4111-8111-111111111111'

  function article(title: string): Record<string, unknown> {
    return { id, status: 'draft', translations: { es: { title } } }
  }

  it('deduplicates snapshots with key-order-insensitive comparison', () => {
    const first = recordArticleHistory(id, article('Uno'))
    expect(first).toHaveLength(1)
    const reordered = { translations: { es: { title: 'Uno' } }, status: 'draft', id }
    expect(recordArticleHistory(id, reordered)).toHaveLength(1)
    expect(recordArticleHistory(id, article('Dos'))).toHaveLength(2)
  })

  it('caps the number of stored versions', () => {
    for (let index = 0; index < 20; index++) recordArticleHistory(id, article(`Versión ${index}`))
    const entries = readArticleHistory(id)
    expect(entries).toHaveLength(12)
    expect(entries[0]?.title).toBe('Versión 19')
    expect(entries.at(-1)?.title).toBe('Versión 8')
  })

  it('skips oversized entries and keeps existing history', () => {
    recordArticleHistory(id, article('Pequeña'))
    const huge = article('Grande')
    huge.extra = 'x'.repeat(600_000)
    expect(recordArticleHistory(id, huge)).toHaveLength(1)
    expect(readArticleHistory(id)[0]?.title).toBe('Pequeña')
  })

  it('keeps the current list when storage rejects a write', () => {
    recordArticleHistory(id, article('Guardada'))
    const spy = vi.spyOn(storage, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError')
    })
    expect(recordArticleHistory(id, article('Nueva'))).toHaveLength(1)
    expect(readArticleHistory(id)[0]?.title).toBe('Guardada')
    spy.mockRestore()
  })

  it('clears history for a deleted article', () => {
    recordArticleHistory(id, article('Uno'))
    clearArticleHistory(id)
    expect(readArticleHistory(id)).toEqual([])
  })
})

describe('inline node comparison', () => {
  it('treats empty text placeholders as empty rich text', () => {
    expect(canonicalInlineNodes([{ type: 'text', text: '' }])).toEqual([])
    expect(sameInlineNodes([{ type: 'text', text: '' }], [])).toBe(true)
  })

  it('merges adjacent runs and sorts marks', () => {
    expect(canonicalInlineNodes([
      { type: 'text', text: 'Hola ', marks: ['em', 'strong'] },
      { type: 'text', text: 'mundo', marks: ['strong', 'em'] },
    ])).toEqual([
      { type: 'text', text: 'Hola mundo', marks: ['strong', 'em'] },
    ])
    expect(sameInlineNodes(
      [{ type: 'text', text: 'A' }, { type: 'text', text: 'B' }],
      [{ type: 'text', text: 'AB' }],
    )).toBe(true)
    expect(sameInlineNodes(
      [{ type: 'text', text: 'A', marks: ['strong'] }],
      [{ type: 'text', text: 'A' }],
    )).toBe(false)
  })

  it('normalizes links and keeps breaks and footnote references', () => {
    expect(canonicalInlineNodes([
      { type: 'link', href: '/blog/', children: [{ type: 'text', text: '' }] },
      { type: 'link', href: '/blog/', children: [{ type: 'text', text: 'Blog', marks: ['em', 'strong'] }] },
      { type: 'break' },
      { type: 'footnoteRef', id: 'nota-1' },
    ])).toEqual([
      { type: 'link', href: '/blog/', children: [{ type: 'text', text: 'Blog', marks: ['strong', 'em'] }] },
      { type: 'break' },
      { type: 'footnoteRef', id: 'nota-1' },
    ])
  })
})

describe('dirty state comparison', () => {
  it('compares canonical snapshots and returns to clean after reverting', () => {
    const draft = reactive<Record<string, any>>({
      title: 'Hola',
      bullets: { es: ['Uno'] },
      cover: { src: '/a.png' },
    })
    const baseline = stableStringify(draft)
    const dirty = computed(() => stableStringify(JSON.parse(JSON.stringify(draft))) !== baseline)

    expect(dirty.value).toBe(false)
    draft.title = 'Adiós'
    expect(dirty.value).toBe(true)
    draft.title = 'Hola'
    expect(dirty.value).toBe(false)
    draft.bullets.es.push('Dos')
    expect(dirty.value).toBe(true)
    draft.bullets.es.pop()
    expect(dirty.value).toBe(false)
  })

  it('keeps normalization guarantees complete for project cover alt text', () => {
    const normalized = normalizeDraft('projects', {
      id: '11111111-1111-4111-8111-111111111111',
      media: { type: 'cover', light: '/l.png', dark: '/d.png', width: 10, height: 10 },
    }) as Record<string, any>
    expect(normalized.media.alt).toEqual({ es: '', en: '' })
  })
})
