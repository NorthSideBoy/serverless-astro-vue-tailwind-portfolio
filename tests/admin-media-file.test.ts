import { describe, expect, it } from 'vitest'
import { acceptedUploadMimes, acceptsMediaFile, mediaMimeForFile } from '../src/lib/admin/mediaFile'

describe('admin media upload rules', () => {
  it('normalizes declared MIME types and infers supported types from extensions', () => {
    expect(mediaMimeForFile({ name: 'foto.JPG', type: '' })).toBe('image/jpeg')
    expect(mediaMimeForFile({ name: 'foto.jpeg', type: '' })).toBe('image/jpeg')
    expect(mediaMimeForFile({ name: 'icono.svg', type: '' })).toBe('image/svg+xml')
    expect(mediaMimeForFile({ name: 'doc.pdf', type: '' })).toBe('application/pdf')
    expect(mediaMimeForFile({ name: 'raro.bin', type: '' })).toBe('')
    expect(mediaMimeForFile({ name: 'x.png', type: 'Image/PNG; charset=binary' })).toBe('image/png')
    expect(mediaMimeForFile({ name: 'x.png', type: 'application/octet-stream' })).toBe('application/octet-stream')
  })

  it('accepts only the MIME types the Worker supports', () => {
    expect(acceptsMediaFile({ name: 'a.png', type: 'image/png' }, 'image', 'projects')).toBe(true)
    expect(acceptsMediaFile({ name: 'a.png', type: '' }, 'image', 'projects')).toBe(true)
    expect(acceptsMediaFile({ name: 'a.gif', type: 'image/gif' }, 'image', 'projects')).toBe(false)
    expect(acceptsMediaFile({ name: 'a.bmp', type: 'image/bmp' }, 'image', 'projects')).toBe(false)
    expect(acceptsMediaFile({ name: 'a.svg', type: 'image/svg+xml' }, 'image', 'projects')).toBe(true)
    expect(acceptsMediaFile({ name: 'a.svg', type: 'image/svg+xml' }, 'image', 'reviews')).toBe(false)
    expect(acceptsMediaFile({ name: 'a.svg', type: '' }, 'svg', 'tech-icons')).toBe(true)
    expect(acceptsMediaFile({ name: 'a.pdf', type: 'application/pdf' }, 'file', 'cv')).toBe(true)
    expect(acceptsMediaFile({ name: 'a.pdf', type: 'application/pdf' }, 'image', 'articles')).toBe(false)
    expect(acceptsMediaFile({ name: 'a.png', type: 'image/png' }, 'file', 'cv')).toBe(false)
    expect(acceptedUploadMimes('image', 'reviews')).not.toContain('image/svg+xml')
  })
})
