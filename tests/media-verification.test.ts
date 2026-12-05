import { describe, expect, it, vi } from 'vitest'
import { collectMediaPaths, verifyMediaObjects } from '../src/lib/server/mediaVerification'

describe('build media verification', () => {
  it('collects nested relative media paths once', () => {
    expect(collectMediaPaths({
      sections: [{ image: '/images/hero.png' }],
      project: {
        cover: { src: '/images/projects/cover.webp', dark: '/images/projects/cover-dark.webp' },
        files: ['/files/articles/spec.pdf', '/images/projects/cover.webp'],
      },
      external: 'https://example.test/image.png',
      link: '/proyectos/',
    }).sort()).toEqual([
      '/files/articles/spec.pdf',
      '/images/hero.png',
      '/images/projects/cover-dark.webp',
      '/images/projects/cover.webp',
    ])
  })

  it('checks every unique path with HEAD and fails on missing objects', async () => {
    const fetcher = vi.fn(async (input: URL | RequestInfo) => {
      const url = String(input)
      return new Response(null, { status: url.endsWith('/images/hero.png') ? 200 : 404 })
    })
    await expect(verifyMediaObjects(
      ['/images/hero.png', '/images/missing.png'],
      'https://media.example.test',
      { fetcher: fetcher as typeof fetch },
    )).rejects.toThrow('/images/missing.png (404)')
    expect(fetcher).toHaveBeenCalledTimes(2)
    expect(fetcher).toHaveBeenCalledWith(
      'https://media.example.test/images/hero.png',
      expect.objectContaining({ method: 'HEAD' }),
    )
  })

  it('can be skipped for fixture or emergency builds', async () => {
    const fetcher = vi.fn(async () => new Response(null, { status: 500 }))
    await expect(verifyMediaObjects(['/images/hero.png'], 'https://media.example.test', {
      fetcher: fetcher as typeof fetch,
      skip: true,
    })).resolves.toEqual(['/images/hero.png'])
    expect(fetcher).not.toHaveBeenCalled()
  })
})
