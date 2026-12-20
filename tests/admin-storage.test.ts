import { describe, expect, it } from 'vitest'
import {
  acceptForPath,
  acceptForPrefix,
  baseNameOf,
  breadcrumbs,
  extensionOf,
  formatBytes,
  isImageAsset,
  joinFolderPath,
  mediaName,
  parentPrefix,
  sanitizeStorageName,
  storageFilterFor,
  storageFolderLabel,
  storageInitialPrefix,
  storageRootFor,
  uploadFormatHint,
  visibleStorageFolder,
} from '../src/lib/admin/storage'

describe('admin storage helpers', () => {
  it('maps every media field kind to its storage root', () => {
    expect(storageRootFor('image')).toBe('images/')
    expect(storageRootFor('file')).toBe('files/')
    expect(storageRootFor('svg')).toBe('images/tech-icons/')
    expect(storageFilterFor('image')).toBe('image')
    expect(storageFilterFor('file')).toBe('file')
    expect(storageFilterFor('svg')).toBe('svg')
  })

  it('builds breadcrumbs inside the picker root', () => {
    expect(breadcrumbs('images/projects/brand/', 'images/')).toEqual([
      { label: 'Imágenes', prefix: 'images/' },
      { label: 'Proyectos', prefix: 'images/projects/' },
      { label: 'brand', prefix: 'images/projects/brand/' },
    ])
    expect(breadcrumbs('images/projects/', '')).toEqual([
      { label: 'Almacenamiento', prefix: '' },
      { label: 'Imágenes', prefix: 'images/' },
      { label: 'Proyectos', prefix: 'images/projects/' },
    ])
  })

  it('sets a useful starting folder for each editor context', () => {
    expect(storageInitialPrefix('image', 'projects')).toBe('images/')
    expect(storageInitialPrefix('image', 'articles')).toBe('images/blog/')
    expect(storageInitialPrefix('image', 'reviews')).toBe('images/reviews/')
    expect(storageInitialPrefix('file', 'articles')).toBe('files/articles/')
    expect(storageInitialPrefix('file', 'cv')).toBe('files/')
    expect(storageInitialPrefix('svg', 'tech-icons')).toBe('images/tech-icons/')
    expect(storageFolderLabel('images/')).toBe('Imágenes')
    expect(storageFolderLabel('files/')).toBe('Documentos')
    expect(storageFolderLabel('images/projects/')).toBe('Proyectos')
    expect(storageFolderLabel('images/tech-icons/')).toBe('Iconos SVG')
  })

  it('describes the accepted formats for each upload destination', () => {
    expect(uploadFormatHint('files/articles/')).toBe('PDF. Máximo 10 MB.')
    expect(uploadFormatHint('images/tech-icons/')).toBe('SVG. Máximo 10 MB.')
    expect(uploadFormatHint('images/reviews/')).toContain('PNG, JPG, WebP o AVIF')
    expect(uploadFormatHint('images/projects/')).toContain('SVG')
    expect(uploadFormatHint('')).toContain('PDF')
  })

  it('keeps the ordinary image picker out of tech-icons', () => {
    expect(visibleStorageFolder('images/projects/', 'image')).toBe(true)
    expect(visibleStorageFolder('images/tech-icons/', 'image')).toBe(false)
    expect(visibleStorageFolder('images/tech-icons/', 'svg')).toBe(true)
    expect(visibleStorageFolder('files/articles/', 'file')).toBe(true)
    expect(visibleStorageFolder('files/articles/', 'image')).toBe(false)
  })

  it('normalizes names to the path alphabet accepted by the Worker', () => {
    expect(sanitizeStorageName('Portada Principal')).toBe('portada-principal')
    expect(sanitizeStorageName('Diseño/2026.png')).toBe('diseno-2026')
    expect(sanitizeStorageName('  --  ')).toBe('')
    expect(sanitizeStorageName('a'.repeat(100))).toHaveLength(80)
    expect(joinFolderPath('images/', 'marca/2026')).toBe('images/marca/2026/')
    expect(joinFolderPath('images/', '../')).toBe('images/')
  })

  it('splits paths and formats file sizes', () => {
    expect(mediaName('/images/projects/cover.png')).toBe('cover.png')
    expect(parentPrefix('/images/projects/cover.png')).toBe('/images/projects/')
    expect(baseNameOf('/images/projects/cover.png')).toBe('cover')
    expect(extensionOf('/images/projects/cover.PNG')).toBe('png')
    expect(isImageAsset('/images/projects/cover.avif')).toBe(true)
    expect(isImageAsset('/files/articles/guide.pdf')).toBe(false)
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(2048)).toBe('2.0 KB')
    expect(formatBytes(3 * 1024 * 1024)).toBe('3.0 MB')
  })

  it('selects the right accept attribute for uploads and replacements', () => {
    expect(acceptForPrefix('files/articles/')).toContain('application/pdf')
    expect(acceptForPrefix('images/tech-icons/')).not.toContain('png')
    expect(acceptForPrefix('images/reviews/')).not.toContain('svg')
    expect(acceptForPath('/files/article.pdf')).toContain('application/pdf')
    expect(acceptForPath('/images/tech-icons/icon.svg')).toContain('image/svg+xml')
    expect(acceptForPath('/images/projects/cover.png')).not.toContain('application/pdf')
  })
})
