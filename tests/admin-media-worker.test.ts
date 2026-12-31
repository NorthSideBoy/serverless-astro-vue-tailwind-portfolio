import { describe, expect, it, vi } from 'vitest'
import { handleMediaRequest, type Env } from '../workers/media/index'
import { findReferences, rewriteReferences } from '../workers/media/references'
import {
  prepareStorageUpload,
  sanitizeIcon,
  validPath,
  validPrefix,
  versionedStorageKey,
} from '../workers/media/files'

const origin = 'https://portfolio.example.test'
const png = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10, 1, 2, 3])
const auth = vi.fn(async () => 'verified-admin-id-token')
type StorageMock = {
  list: ReturnType<typeof vi.fn>
  get: ReturnType<typeof vi.fn>
  put: ReturnType<typeof vi.fn>
  head: ReturnType<typeof vi.fn>
  delete: ReturnType<typeof vi.fn>
}
const env = () => ({
  MEDIA: {
    list: vi.fn(async () => ({
      objects: [{ key: 'images/projects/cover.png', size: 100, uploaded: new Date('2026-01-01'), httpMetadata: { contentType: 'image/png' } }],
      delimitedPrefixes: [] as string[],
      truncated: false,
    })),
    put: vi.fn(async () => ({})),
    get: vi.fn(async () => null),
    head: vi.fn(async () => ({})),
    delete: vi.fn(async () => {}),
  } as unknown as StorageMock & Env['MEDIA'],
  FIREBASE_PROJECT_ID: 'portfolio-fixture',
  ALLOWED_ORIGINS: origin,
})

function request(method: string, url = 'https://admin-media.example.test/assets', options: RequestInit = {}) {
  return new Request(url, { ...options, method, headers: { origin, ...options.headers } })
}

describe('media Worker file boundary', () => {
  it('marks PDF uploads as attachments', () => {
    const pdf = new TextEncoder().encode('%PDF-1.4\n')
    expect(prepareStorageUpload(pdf, 'application/pdf', 'files/articles/', 'Guía').contentDisposition)
      .toBe('attachment')
    const cv = prepareStorageUpload(pdf, 'application/pdf', 'files/')
    expect(cv.key).toMatch(/^files\/[a-f0-9]{32}\.pdf$/)
    expect(cv.contentDisposition).toBe('attachment')
    expect(() => prepareStorageUpload(png, 'image/png', 'files/')).toThrow('INVALID_FILE')
  })

  it('generates unique paths under the requested prefix and rejects wrong file kinds', () => {
    const uploaded = prepareStorageUpload(png, 'image/png', 'images/projects/')
    expect(uploaded.key).toMatch(/^images\/projects\/[a-f0-9]{32}\.png$/)
    expect(prepareStorageUpload(png, 'image/png', 'images/projects/').key).not.toBe(uploaded.key)
    expect(() => prepareStorageUpload(png, 'application/pdf', 'images/articles/')).toThrow('INVALID_FILE')
    expect(() => prepareStorageUpload(png, 'image/png', 'images/tech-icons/')).toThrow('INVALID_FILE')
    expect(() => prepareStorageUpload(new TextEncoder().encode('<svg viewBox="0 0 1 1"/>'), 'image/svg+xml', 'images/reviews/')).toThrow('INVALID_FILE')
    expect(prepareStorageUpload(new TextEncoder().encode('<svg viewBox="0 0 1 1"/>'), 'image/svg+xml', 'images/projects/').key)
      .toMatch(/^images\/projects\/[a-f0-9]{32}\.svg$/)
    expect(validPath('/images/projects/ok.png')).toBe(true)
    expect(validPath('/images/../hidden.png')).toBe(false)
    expect(validPath('/files/article.pdf?x=1')).toBe(false)
    expect(validPrefix('images/')).toBe(true)
    expect(validPrefix('files/articles/')).toBe(true)
    expect(validPrefix('images')).toBe(false)
    expect(validPrefix('../images/')).toBe(false)
    expect(prepareStorageUpload(png, 'image/png', 'images/projects/', 'Portada Principal').key)
      .toBe('images/projects/portada-principal.png')
  })

  it('versions replacements with a new immutable key', async () => {
    const first = await versionedStorageKey('/images/projects/cover.png', 'png', png)
    const second = await versionedStorageKey('/images/projects/cover.png', 'png', new Uint8Array([...png, 4]))
    expect(first).toMatch(/^\/images\/projects\/cover-[a-f0-9]{8}\.png$/)
    expect(second).not.toBe(first)
  })

  it('rebuilds safe SVG icons and rejects markup with remote resources or scripts', () => {
    expect(sanitizeIcon('<svg viewBox="0 0 24 24"><path fill="#000" d="M1 2L3 4z"/></svg>'))
      .toContain('<path fill="#000" d="M1 2L3 4z"></path>')
    for (const unsafe of [
      '<svg viewBox="0 0 1 1" onload="alert(1)"/>',
      '<svg viewBox="0 0 1 1"><foreignObject/></svg>',
      '<svg viewBox="0 0 1 1"><path fill="url(http://evil.test/a)" d="M1 1"/></svg>',
      '<!DOCTYPE svg [<!ENTITY x SYSTEM "file:///etc/passwd">]><svg viewBox="0 0 1 1"/>',
    ]) expect(() => sanitizeIcon(unsafe)).toThrow('SVG_UNSAFE')
  })
})

describe('media Worker authorization and object operations', () => {
  it('rejects foreign origins and unauthenticated requests without reading R2', async () => {
    const storage = env()
    const foreign = request('GET', 'https://admin-media.example.test/assets?prefix=images%2F&filter=image', { headers: { origin: 'https://other.test' } })
    expect((await handleMediaRequest(foreign, storage as Env, { authenticate: auth })).status).toBe(403)
    const denied = await handleMediaRequest(request('GET', 'https://admin-media.example.test/assets?prefix=images%2F&filter=image'), storage as Env, {
      authenticate: async () => { throw new Error('bad token') },
    })
    expect(denied.status).toBe(401)
    expect(storage.MEDIA.list).not.toHaveBeenCalled()
  })

  it('lists only the requested prefix and returns relative media paths', async () => {
    const storage = env()
    const response = await handleMediaRequest(request('GET', 'https://admin-media.example.test/assets?prefix=images%2F&filter=image'), storage as Env, { authenticate: auth })
    expect(response.status).toBe(200)
    expect((await response.json()).items[0].path).toBe('/images/projects/cover.png')
    expect(storage.MEDIA.list).toHaveBeenCalledWith(expect.objectContaining({ prefix: 'images/' }))
  })

  it('does not offer Stack SVG icons or non-image files for an ordinary image field', async () => {
    const storage = env()
    storage.MEDIA.list.mockResolvedValueOnce({
      objects: [
        { key: 'images/tech-icons/icon.svg', size: 100, uploaded: new Date('2026-01-01'), httpMetadata: { contentType: 'image/svg+xml' } },
        { key: 'images/projects/logo.svg', size: 100, uploaded: new Date('2026-01-01'), httpMetadata: { contentType: 'image/svg+xml' } },
        { key: 'images/projects/page.html', size: 100, uploaded: new Date('2026-01-01'), httpMetadata: { contentType: 'text/html' } },
        { key: 'images/projects/cover.png', size: 100, uploaded: new Date('2026-01-01'), httpMetadata: { contentType: 'image/png' } },
      ],
      truncated: false,
    })
    const response = await handleMediaRequest(request('GET', 'https://admin-media.example.test/assets?prefix=images%2F&filter=image'), storage as Env, { authenticate: auth })
    expect((await response.json()).items.map((item: { path: string }) => item.path))
      .toEqual(['/images/projects/logo.svg', '/images/projects/cover.png'])
  })

  it('checks the bytes and returns the newly uploaded path', async () => {
    const storage = env()
    const response = await handleMediaRequest(request('POST', 'https://admin-media.example.test/assets/upload?prefix=images%2Fprojects%2F', {
      headers: { 'content-type': 'image/png', 'content-length': String(png.length) },
      body: png,
    }), storage as Env, { authenticate: auth })
    expect(response.status).toBe(201)
    expect((await response.json()).path).toMatch(/^\/images\/projects\/[a-f0-9]{32}\.png$/)
    expect(storage.MEDIA.put).toHaveBeenCalledWith(expect.any(String), png, expect.objectContaining({
      httpMetadata: expect.objectContaining({ contentType: 'image/png', cacheControl: expect.stringContaining('immutable') }),
    }))
  })

  it('blocks deletion when any Firestore record references the path', async () => {
    const storage = env()
    const response = await handleMediaRequest(request('DELETE', 'https://admin-media.example.test/assets?path=%2Fimages%2Fprojects%2Fcover.png'), storage as Env, {
      authenticate: auth, references: async () => ['projects/example'],
    })
    expect(response.status).toBe(409)
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
    expect((await response.json()).references).toEqual(['projects/example'])
  })

  it('rejects unsafe SVGs with a specific message', async () => {
    const storage = env()
    const svg = new TextEncoder().encode('<svg viewBox="0 0 1 1"><script>alert(1)</script></svg>')
    const response = await handleMediaRequest(request('POST', 'https://admin-media.example.test/assets/upload?prefix=images%2Fprojects%2F', {
      headers: { 'content-type': 'image/svg+xml', 'content-length': String(svg.length) },
      body: svg,
    }), storage as Env, { authenticate: auth })
    expect(response.status).toBe(400)
    expect((await response.json()).error).toContain('El SVG')
    expect(storage.MEDIA.put).not.toHaveBeenCalled()
  })

  it('limits the actual streamed size even if a client lies about content-length', async () => {
    const storage = env()
    const response = await handleMediaRequest(request('POST', 'https://admin-media.example.test/assets/upload?prefix=images%2Fprojects%2F', {
      headers: { 'content-type': 'image/png', 'content-length': '1' },
      body: new Uint8Array(10 * 1024 * 1024 + 1),
    }), storage as Env, { authenticate: auth })
    expect(response.status).toBe(413)
    expect(storage.MEDIA.put).not.toHaveBeenCalled()
  })

  it('fails closed on Firestore errors and trashes only an unreferenced object', async () => {
    const storage = env()
    storage.MEDIA.get.mockResolvedValueOnce({
      arrayBuffer: async () => png.buffer,
      httpMetadata: { contentType: 'image/png' },
      size: png.length,
    })
    const target = request('DELETE', 'https://admin-media.example.test/assets?path=%2Fimages%2Fprojects%2Fcover.png')
    const fail = await handleMediaRequest(target, storage as Env, {
      authenticate: auth, references: async () => { throw new Error('Firestore unavailable') },
    })
    expect(fail.status).toBe(503)
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
    const ok = await handleMediaRequest(target, storage as Env, { authenticate: auth, references: async () => [] })
    expect(ok.status).toBe(200)
    const data = await ok.json()
    expect(data.removed).toBe('/images/projects/cover.png')
    expect(data.trashKey).toMatch(/^trash\/[a-f0-9-]+\/images\/projects\/cover\.png$/)
    expect(storage.MEDIA.put).toHaveBeenCalledWith(
      data.trashKey,
      png,
      expect.objectContaining({
        onlyIf: { etagDoesNotMatch: '*' },
        httpMetadata: expect.objectContaining({ cacheControl: 'no-store' }),
      }),
    )
    expect(storage.MEDIA.delete).toHaveBeenCalledWith('images/projects/cover.png')
  })
})

describe('storage explorer API', () => {
  it('lists virtual folders and files for the requested prefix', async () => {
    const storage = env()
    storage.MEDIA.list.mockResolvedValueOnce({
      objects: [
        { key: 'images/projects/cover.png', size: 100, uploaded: new Date('2026-01-01'), httpMetadata: { contentType: 'image/png' } },
        { key: 'images/projects/notes.pdf', size: 200, uploaded: new Date('2026-01-02'), httpMetadata: { contentType: 'application/pdf' } },
      ],
      delimitedPrefixes: ['images/projects/'],
      truncated: false,
    })
    const response = await handleMediaRequest(
      request('GET', 'https://admin-media.example.test/assets?prefix=images%2F&filter=image'),
      storage as Env,
      { authenticate: auth },
    )
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data.folders).toEqual([{ prefix: 'images/projects/', name: 'projects' }])
    expect(data.items.map((item: { path: string }) => item.path)).toEqual(['/images/projects/cover.png'])
    expect(storage.MEDIA.list).toHaveBeenCalledWith(expect.objectContaining({
      prefix: 'images/',
      delimiter: '/',
      include: ['httpMetadata'],
    }))
  })

  it('keeps the storage root to the public images and files folders', async () => {
    const storage = env()
    storage.MEDIA.list.mockResolvedValueOnce({
      objects: [],
      delimitedPrefixes: ['images/', 'files/', 'private/'],
      truncated: false,
    })
    const response = await handleMediaRequest(
      request('GET', 'https://admin-media.example.test/assets?prefix=&filter=all'),
      storage as Env,
      { authenticate: auth },
    )
    expect((await response.json()).folders.map((folder: { name: string }) => folder.name))
      .toEqual(['files', 'images'])
  })

  it('still offers the two base folders when the bucket has no objects yet', async () => {
    const storage = env()
    storage.MEDIA.list.mockResolvedValueOnce({ objects: [], delimitedPrefixes: [], truncated: false })
    const response = await handleMediaRequest(
      request('GET', 'https://admin-media.example.test/assets?prefix=&filter=all'),
      storage as Env,
      { authenticate: auth },
    )
    expect((await response.json()).folders).toEqual([
      { prefix: 'files/', name: 'files' },
      { prefix: 'images/', name: 'images' },
    ])
  })

  it('lists trash entries with their original paths', async () => {
    const storage = env()
    storage.MEDIA.list.mockResolvedValueOnce({
      objects: [{
        key: 'trash/123e4567-e89b-12d3-a456-426614174000/images/projects/cover.png',
        size: 100,
        uploaded: new Date('2026-01-01'),
        httpMetadata: { contentType: 'image/png' },
      }],
      truncated: false,
    })
    const response = await handleMediaRequest(
      request('GET', 'https://admin-media.example.test/assets?trash=1'),
      storage as Env,
      { authenticate: auth },
    )
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data.items).toEqual([{
      trashKey: 'trash/123e4567-e89b-12d3-a456-426614174000/images/projects/cover.png',
      path: '/images/projects/cover.png',
      size: 100,
      uploaded: '2026-01-01T00:00:00.000Z',
      type: 'image/png',
    }])
    expect(storage.MEDIA.list).toHaveBeenCalledWith(expect.objectContaining({ prefix: 'trash/' }))
  })

  it('uploads into an explicit folder with a readable name', async () => {
    const storage = env()
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/upload?prefix=images%2Fprojects%2F&name=Portada%20Principal', {
        headers: { 'content-type': 'image/png', 'content-length': String(png.length) },
        body: png,
      }),
      storage as Env,
      { authenticate: auth },
    )
    expect(response.status).toBe(201)
    expect((await response.json()).path).toBe('/images/projects/portada-principal.png')
    expect(storage.MEDIA.put).toHaveBeenCalledWith(
      'images/projects/portada-principal.png',
      png,
      expect.objectContaining({
        httpMetadata: expect.objectContaining({
          contentType: 'image/png',
          cacheControl: 'public, max-age=0, must-revalidate',
        }),
      }),
    )
  })

  it('rejects readable keys that would be too long to manage later', () => {
    const prefix = `images/${'a'.repeat(500)}/`
    expect(() => prepareStorageUpload(png, 'image/png', prefix, 'Portada')).toThrow('INVALID_NAME')
  })

  it('restores an object from the trash when the original path is free', async () => {
    const storage = env()
    storage.MEDIA.get.mockResolvedValueOnce({
      arrayBuffer: async () => png.buffer,
      httpMetadata: { contentType: 'image/png' },
      size: png.length,
    })
    storage.MEDIA.head.mockResolvedValueOnce(null)
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/restore', {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ trashKey: `trash/123e4567-e89b-12d3-a456-426614174000/images/projects/cover.png` }),
      }),
      storage as Env,
      { authenticate: auth },
    )
    expect(response.status).toBe(200)
    expect((await response.json()).restored).toBe('/images/projects/cover.png')
    expect(storage.MEDIA.put).toHaveBeenCalledWith(
      'images/projects/cover.png',
      png,
      expect.objectContaining({
        httpMetadata: expect.objectContaining({
          contentType: 'image/png',
          cacheControl: 'public, max-age=0, must-revalidate',
        }),
      }),
    )
    expect(storage.MEDIA.delete).toHaveBeenCalledWith('trash/123e4567-e89b-12d3-a456-426614174000/images/projects/cover.png')
  })

  it('discards a trash object permanently', async () => {
    const storage = env()
    const trashKey = 'trash/123e4567-e89b-12d3-a456-426614174000/files/articles/said-lucena-cv.pdf'
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/discard', {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ trashKey }),
      }),
      storage as Env,
      { authenticate: auth },
    )
    expect(response.status).toBe(200)
    expect((await response.json()).discarded).toBe(trashKey)
    expect(storage.MEDIA.delete).toHaveBeenCalledWith(trashKey)
  })

  it('rejects a malformed trash key without touching R2', async () => {
    const storage = env()
    for (const trashKey of ['', 'trash/only-one-segment', 'images/projects/cover.png', 'trash/../secret']) {
      const response = await handleMediaRequest(
        request('POST', 'https://admin-media.example.test/assets/discard', {
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ trashKey }),
        }),
        storage as Env,
        { authenticate: auth },
      )
      expect(response.status).toBe(400)
    }
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
  })

  it('treats discarding an already-expired trash object as success', async () => {
    const storage = env()
    storage.MEDIA.delete.mockResolvedValueOnce(undefined)
    const trashKey = 'trash/123e4567-e89b-12d3-a456-426614174000/files/articles/expired.pdf'
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/discard', {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ trashKey }),
      }),
      storage as Env,
      { authenticate: auth },
    )
    expect(response.status).toBe(200)
    expect((await response.json()).discarded).toBe(trashKey)
  })

  it('renames an unreferenced object without deleting the previous key', async () => {
    const storage = env()
    storage.MEDIA.get.mockResolvedValueOnce({
      arrayBuffer: async () => png.buffer,
      httpMetadata: { contentType: 'image/png', cacheControl: 'public, max-age=31536000, immutable' },
      size: png.length,
    })
    storage.MEDIA.head.mockResolvedValueOnce(null)
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/rename', {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from: '/images/projects/cover.png', to: '/images/projects/portada.png' }),
      }),
      storage as Env,
      { authenticate: auth, references: async () => [] },
    )
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data.path).toBe('/images/projects/portada.png')
    expect(data.retainedOriginal).toBe(true)
    expect(storage.MEDIA.put).toHaveBeenCalledWith(
      'images/projects/portada.png',
      png,
      expect.objectContaining({
        httpMetadata: expect.objectContaining({ cacheControl: 'public, max-age=0, must-revalidate' }),
      }),
    )
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
  })

  it('keeps the old object when a renamed file updates Firestore references', async () => {
    const storage = env()
    storage.MEDIA.get.mockResolvedValueOnce({
      arrayBuffer: async () => png.buffer,
      httpMetadata: { contentType: 'image/png' },
      size: png.length,
    })
    storage.MEDIA.head.mockResolvedValueOnce(null)
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/rename', {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from: '/images/projects/cover.png', to: '/images/projects/portada.png' }),
      }),
      storage as Env,
      {
        authenticate: auth,
        references: async () => ['projects/example'],
        rewrite: async () => ({ updated: ['projects/example'], failed: [] }),
      },
    )
    expect(response.status).toBe(200)
    expect((await response.json()).retainedOriginal).toBe(true)
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
  })

  it('does not delete the original when a rename cannot finish rewriting references', async () => {
    const storage = env()
    storage.MEDIA.get.mockResolvedValueOnce({
      arrayBuffer: async () => png.buffer,
      httpMetadata: { contentType: 'image/png' },
      size: png.length,
    })
    storage.MEDIA.head.mockResolvedValueOnce(null)
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/rename', {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from: '/images/projects/cover.png', to: '/images/projects/portada.png' }),
      }),
      storage as Env,
      {
        authenticate: auth,
        references: async () => ['projects/example'],
        rewrite: async () => ({ updated: [], failed: ['projects/example'] }),
      },
    )
    expect(response.status).toBe(503)
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
  })

  it('resumes a rename when a previous attempt already copied the same bytes', async () => {
    const storage = env()
    storage.MEDIA.get.mockResolvedValue({
      arrayBuffer: async () => png.buffer,
      httpMetadata: { contentType: 'image/png' },
      size: png.length,
    })
    storage.MEDIA.head.mockResolvedValue({})
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/rename', {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from: '/images/projects/cover.png', to: '/images/projects/portada.png' }),
      }),
      storage as Env,
      {
        authenticate: auth,
        references: async () => ['projects/example'],
        rewrite: async () => ({ updated: ['projects/example'], failed: [] }),
      },
    )
    expect(response.status).toBe(200)
    expect(storage.MEDIA.put).not.toHaveBeenCalled()
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
  })

  it('does not overwrite a different existing file during rename', async () => {
    const storage = env()
    storage.MEDIA.get
      .mockResolvedValueOnce({
        arrayBuffer: async () => png.buffer,
        httpMetadata: { contentType: 'image/png' },
        size: png.length,
      })
      .mockResolvedValueOnce({
        arrayBuffer: async () => new Uint8Array([...png, 9]).buffer,
        httpMetadata: { contentType: 'image/png' },
        size: png.length + 1,
      })
    storage.MEDIA.head.mockResolvedValue({})
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/rename', {
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ from: '/images/projects/cover.png', to: '/images/projects/portada.png' }),
      }),
      storage as Env,
      { authenticate: auth, references: async () => [] },
    )
    expect(response.status).toBe(409)
    expect(storage.MEDIA.put).not.toHaveBeenCalled()
  })

  it('replaces an object with a new version and keeps the old one when referenced', async () => {
    const storage = env()
    storage.MEDIA.head.mockImplementation(async (key: string) => (
      key === 'images/projects/cover.png' ? {} : null
    ))
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/replace?path=%2Fimages%2Fprojects%2Fcover.png', {
        headers: { 'content-type': 'image/png', 'content-length': String(png.length) },
        body: png,
      }),
      storage as Env,
      {
        authenticate: auth,
        references: async () => ['projects/example'],
        rewrite: async () => ({ updated: ['projects/example'], failed: [] }),
      },
    )
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data.path).toMatch(/^\/images\/projects\/cover-[a-f0-9]{8}\.png$/)
    expect(data.previousPath).toBe('/images/projects/cover.png')
    expect(data.retainedOriginal).toBe(true)
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
  })

  it('replaces an unreferenced object without deleting its previous version', async () => {
    const storage = env()
    storage.MEDIA.head.mockImplementation(async (key: string) => (
      key === 'images/projects/cover.png' ? {} : null
    ))
    const response = await handleMediaRequest(
      request('POST', 'https://admin-media.example.test/assets/replace?path=%2Fimages%2Fprojects%2Fcover.png', {
        headers: { 'content-type': 'image/png', 'content-length': String(png.length) },
        body: png,
      }),
      storage as Env,
      { authenticate: auth, references: async () => [] },
    )
    expect(response.status).toBe(200)
    const data = await response.json()
    expect(data.retainedOriginal).toBe(true)
    expect(data.previousPath).toBe('/images/projects/cover.png')
    expect(storage.MEDIA.delete).not.toHaveBeenCalled()
  })
})

describe('Firestore reference scan', () => {
  it('checks nested paths across paginated documents', async () => {
    const fetcher = vi.fn(async (input: URL | RequestInfo) => {
      const url = new URL(String(input))
      if (!url.pathname.endsWith('/projects')) return Response.json({})
      if (!url.searchParams.get('pageToken')) return Response.json({
        documents: [{ name: 'projects/first', fields: { title: { stringValue: 'First' } } }],
        nextPageToken: 'page-2',
      })
      return Response.json({
        documents: [{
          name: 'projects/second',
          fields: { media: { mapValue: { fields: {
            sources: { arrayValue: { values: [{ stringValue: '/images/projects/cover.png' }] } },
          } } } },
        }],
      })
    })
    expect(await findReferences('/images/projects/cover.png', 'portfolio-fixture', 'token', fetcher as typeof fetch))
      .toEqual(['projects/second'])
    expect(fetcher).toHaveBeenCalledWith(expect.any(URL), expect.objectContaining({
      headers: { authorization: 'Bearer token' },
    }))
  })

  it('does not treat denied or incomplete reads as an empty graph', async () => {
    await expect(findReferences('/images/a.png', 'portfolio-fixture', 'token',
      vi.fn(async () => new Response(null, { status: 403 })) as typeof fetch)).rejects.toThrow('REFERENCE_CHECK_FAILED')
  })

  it('rewrites nested references with an update-time precondition', async () => {
    const patches: { url: URL; body: any }[] = []
    const article = {
      name: 'projects/p/databases/(default)/documents/articles/a1',
      updateTime: '2026-01-01T00:00:00Z',
      fields: {
        id: { stringValue: 'a1' },
        cover: { mapValue: { fields: {
          src: { stringValue: '/images/a.png' },
          alt: { stringValue: 'Portada' },
        } } },
        translations: { mapValue: { fields: {
          es: { mapValue: { fields: {
            blocks: { arrayValue: { values: [{ mapValue: { fields: {
              src: { stringValue: '/images/a.png' },
            } } }] } },
          } } },
        } } },
      },
    }
    const review = {
      name: 'projects/p/databases/(default)/documents/reviews/r1',
      updateTime: '2026-01-02T00:00:00Z',
      fields: {
        approved: { booleanValue: true },
        source: { stringValue: 'editorial' },
        author: { mapValue: { fields: {
          name: { stringValue: 'Autora' },
          photo: { stringValue: '/images/a.png' },
        } } },
      },
    }
    const fetcher = vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      const url = new URL(String(input))
      if (init?.method === 'PATCH') {
        patches.push({ url, body: JSON.parse(String(init.body)) })
        return Response.json({})
      }
      if (url.pathname.endsWith('/articles')) return Response.json({ documents: [article] })
      if (url.pathname.endsWith('/reviews')) return Response.json({ documents: [review] })
      return Response.json({})
    })

    const result = await rewriteReferences('/images/a.png', '/images/b.png', 'portfolio-fixture', 'token', fetcher as typeof fetch)
    expect(result.updated.sort()).toEqual(['articles/a1', 'reviews/r1'])
    expect(result.failed).toEqual([])

    const articlePatch = patches.find((patch) => patch.body.fields.id?.stringValue === 'a1')
    expect(articlePatch?.body.fields.cover.mapValue.fields.src.stringValue).toBe('/images/b.png')
    expect(articlePatch?.body.fields.translations.mapValue.fields.es.mapValue.fields.blocks.arrayValue.values[0].mapValue.fields.src.stringValue)
      .toBe('/images/b.png')
    expect(articlePatch?.url.searchParams.getAll('updateMask.fieldPaths')).toEqual(['cover', 'translations'])
    expect(articlePatch?.url.searchParams.get('currentDocument.updateTime')).toBe('2026-01-01T00:00:00Z')

    const reviewPatch = patches.find((patch) => patch.body.fields.source?.stringValue === 'editorial')
    expect(reviewPatch?.body.fields.author.mapValue.fields.photo.stringValue).toBe('/images/b.png')
    expect(reviewPatch?.body.fields.approved.booleanValue).toBe(false)
    expect(reviewPatch?.url.searchParams.getAll('updateMask.fieldPaths')).toEqual(['author', 'approved'])
  })

  it('reports documents that could not be rewritten without claiming success', async () => {
    const article = {
      name: 'projects/p/databases/(default)/documents/articles/a1',
      updateTime: '2026-01-01T00:00:00Z',
      fields: { cover: { mapValue: { fields: { src: { stringValue: '/images/a.png' } } } } },
    }
    const fetcher = vi.fn(async (input: URL | RequestInfo, init?: RequestInit) => {
      const url = new URL(String(input))
      if (init?.method === 'PATCH') return new Response(null, { status: 403 })
      if (url.pathname.endsWith('/articles')) return Response.json({ documents: [article] })
      return Response.json({})
    })
    const result = await rewriteReferences('/images/a.png', '/images/b.png', 'portfolio-fixture', 'token', fetcher as typeof fetch)
    expect(result.updated).toEqual([])
    expect(result.failed).toEqual(['articles/a1'])
  })
})
