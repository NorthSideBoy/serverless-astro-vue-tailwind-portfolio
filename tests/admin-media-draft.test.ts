import { describe, expect, it } from 'vitest'
import {
  blankProjectMedia,
  isProjectMediaType,
  projectMediaIssue,
  switchProjectMedia,
} from '../src/components/admin/lib/mediaDraft'

const cover = {
  type: 'cover',
  light: '/images/p_access_light.png',
  dark: '/images/p_access_dark.png',
  alt: { es: 'Portada clara', en: 'Light cover' },
  width: 1280,
  height: 800,
}

describe('project media draft', () => {
  it('recognizes only the three schema media types', () => {
    expect(isProjectMediaType('cover')).toBe(true)
    expect(isProjectMediaType('logo')).toBe(true)
    expect(isProjectMediaType('monogram')).toBe(true)
    expect(isProjectMediaType('image')).toBe(false)
    expect(isProjectMediaType(null)).toBe(false)
  })

  it('builds a blank shape for each type with the fields the schema validates', () => {
    expect(blankProjectMedia('cover')).toEqual({
      type: 'cover',
      light: '',
      dark: '',
      alt: { es: '', en: '' },
      width: 1600,
      height: 1000,
      fit: 'cover',
    })
    expect(blankProjectMedia('logo')).toEqual({ type: 'logo', src: '', width: 240, height: 240, fit: 'contain' })
    expect(blankProjectMedia('monogram')).toEqual({ type: 'monogram', label: '' })
  })

  it('restores the cover values after visiting logo and coming back', () => {
    const first = switchProjectMedia(cover, 'logo', new Map())
    expect(first.media).toEqual(blankProjectMedia('logo'))
    expect(first.cache.get('cover')).toEqual(cover)

    const second = switchProjectMedia(first.media, 'cover', first.cache)
    expect(second.media).toEqual(cover)
    expect(JSON.stringify(second.media)).toBe(JSON.stringify(cover))
  })

  it('keeps edits made before switching away', () => {
    const edited = { ...cover, light: '/images/edited_light.png', width: 1440 }
    const logo = switchProjectMedia(edited, 'logo', new Map())
    const restored = switchProjectMedia(logo.media, 'cover', logo.cache)
    expect(restored.media).toEqual(edited)
  })

  it('does not leak values between types', () => {
    const logo = switchProjectMedia(cover, 'logo', new Map())
    const monogram = switchProjectMedia(logo.media, 'monogram', logo.cache)
    expect(monogram.media).toEqual(blankProjectMedia('monogram'))
    const backToLogo = switchProjectMedia(monogram.media, 'logo', monogram.cache)
    expect(backToLogo.media).toEqual(blankProjectMedia('logo'))
  })
})

describe('project media requirements', () => {
  it('accepts a complete medium of each type', () => {
    expect(projectMediaIssue(cover)).toBe('')
    expect(projectMediaIssue({ type: 'logo', src: '/images/logo.png', width: 240, height: 240 })).toBe('')
    expect(projectMediaIssue({ type: 'monogram', label: 'SL' })).toBe('')
  })

  it('explains an incomplete cover without pretending it is valid', () => {
    expect(projectMediaIssue({ ...cover, light: '' })).toBe('La portada necesita la imagen para tema claro.')
    expect(projectMediaIssue({ ...cover, dark: '' })).toBe('La portada necesita la imagen para tema oscuro.')
    expect(projectMediaIssue({ ...cover, light: '', dark: '' })).toBe('La portada necesita las imágenes para tema claro y oscuro.')
    expect(projectMediaIssue({ ...cover, alt: { es: 'Solo español', en: '' } })).toBe('La portada necesita el texto alternativo en ambos idiomas.')
    expect(projectMediaIssue({ ...cover, width: 0 })).toBe('No se pudieron detectar las dimensiones de la portada. Vuelve a subir la imagen o selecciona otra.')
  })

  it('explains missing logo, monogram or type', () => {
    expect(projectMediaIssue({ type: 'logo', src: '', width: 240, height: 240 })).toBe('El logo necesita un archivo.')
    expect(projectMediaIssue({ type: 'logo', src: '/images/logo.png', width: 0, height: 240 })).toBe('No se pudieron detectar las dimensiones del logo. Vuelve a subir la imagen o selecciona otra.')
    expect(projectMediaIssue({ type: 'monogram', label: '' })).toBe('El monograma necesita una o dos letras.')
    expect(projectMediaIssue({ type: 'image' })).toBe('Selecciona Portada, Logo o Monograma.')
    expect(projectMediaIssue({})).toBe('Selecciona Portada, Logo o Monograma.')
  })
})
