import { describe, expect, it, vi } from 'vitest'
import { checkMediaAvailability, checkMediaIssues, clearMediaCheckCache, referencedMediaPaths } from '../src/lib/admin/media'

describe('admin R2 validation', () => {
  it('checks unique image and file references throughout nested article blocks', () => {
    expect(referencedMediaPaths({
      cover: { src: '/images/blog/cover.png', darkSrc: '/images/blog/cover.png' },
      blocks: [{ src: '/files/article.pdf' }, { url: 'https://example.com' }],
    })).toEqual(['/images/blog/cover.png', '/files/article.pdf'])
  })

  it('rejects a missing object before the Firestore write', async () => {
    const fetchHead = vi.fn(async () => new Response(null, { status: 404 }))
    expect(await checkMediaAvailability({ src: '/images/missing.png' }, {
      resolveUrl: (path) => `https://storage.example.test${path}`,
      fetchHead,
    })).toEqual(['/images/missing.png: el archivo no existe o no está disponible.'])
    expect(fetchHead).toHaveBeenCalledWith('https://storage.example.test/images/missing.png', expect.objectContaining({ method: 'HEAD' }))
  })

  it('reports every field that points to the same missing object, checking it only once', async () => {
    const fetchHead = vi.fn(async () => new Response(null, { status: 404 }))
    const issues = await checkMediaIssues({
      cover: { src: '/images/missing.png' },
      translations: { es: { blocks: [{ type: 'image', darkSrc: '/images/missing.png' }] } },
    }, { resolveUrl: (path) => `https://storage.example.test${path}`, fetchHead })
    expect(issues.map((issue) => issue.field)).toEqual([
      'cover.src', 'translations.es.blocks.0.darkSrc',
    ])
    expect(fetchHead).toHaveBeenCalledTimes(1)
  })

  it('requires an image MIME type and fails closed on network errors', async () => {
    const resolveUrl = (path: string) => `https://storage.example.test${path}`
    expect(await checkMediaAvailability({ src: '/images/fake.png' }, {
      resolveUrl,
      fetchHead: async () => new Response(null, { headers: { 'content-type': 'text/html' } }),
    })).toEqual(['/images/fake.png: no es una imagen válida.'])
    expect(await checkMediaAvailability({ src: '/images/offline.png' }, {
      resolveUrl,
      fetchHead: async () => { throw new Error('network') },
    })).toEqual(['/images/offline.png: no se pudo comprobar el archivo. Revisa la conexión y CORS.'])
  })

  it('accepts existing images and non-HTML files', async () => {
    const issues = await checkMediaAvailability({
      image: '/images/ok.svg',
      file: '/files/ok.pdf',
    }, {
      resolveUrl: (path) => `https://storage.example.test${path}`,
      fetchHead: async (url) => new Response(null, {
        headers: { 'content-type': url.includes('/images/') ? 'image/svg+xml' : 'application/pdf' },
      }),
    })
    expect(issues).toEqual([])
  })

  it('does not trust a relative local asset URL as evidence of an R2 object', async () => {
    const fetchHead = vi.fn()
    expect(await checkMediaAvailability({ src: '/images/local.png' }, {
      resolveUrl: (path) => path, fetchHead,
    })).toEqual(['/images/local.png: falta configurar el dominio público del almacenamiento.'])
    expect(fetchHead).not.toHaveBeenCalled()
  })

  it('reuses a successful media check while keeping failures retryable', async () => {
    clearMediaCheckCache()
    const fetchHead = vi.fn(async (url: string) => new Response(null, {
      headers: { 'content-type': url.endsWith('.pdf') ? 'application/pdf' : 'image/png' },
    }))
    const options = {
      resolveUrl: (path: string) => `https://storage.example.test${path}`,
      fetchHead,
    }
    expect(await checkMediaAvailability({ src: '/images/cached-ok.png' }, options)).toEqual([])
    expect(await checkMediaAvailability({ src: '/images/cached-ok.png' }, options)).toEqual([])
    expect(fetchHead).toHaveBeenCalledTimes(1)

    const failing = vi.fn(async () => new Response(null, { status: 404 }))
    const failingOptions = {
      resolveUrl: (path: string) => `https://storage.example.test${path}`,
      fetchHead: failing,
    }
    expect(await checkMediaAvailability({ src: '/images/not-cached.png' }, failingOptions)).not.toEqual([])
    expect(await checkMediaAvailability({ src: '/images/not-cached.png' }, failingOptions)).not.toEqual([])
    expect(failing).toHaveBeenCalledTimes(2)
  })
})
