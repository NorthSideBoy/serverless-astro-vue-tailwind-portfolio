import { describe, expect, it } from 'vitest'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { articleSchema } from '../src/data/schemas/article/document'
import { imageAspectSchema } from '../src/data/schemas/article/media'
import { projectSchema } from '../src/data/schemas/project'
import {
  IMAGE_FIT_OPTIONS,
  imageFitClass,
  imageFitHint,
  imageFitLabel,
  imageFitValues,
  isImageFit,
} from '../src/data/imageFit'
import {
  aspectCssValue,
  coverAspectStyle,
  dimensionsSummary,
  effectiveAspectValue,
  frameAspectStyle,
  isValidAspect,
  matchingAspectPreset,
  ratioFromDimensions,
} from '../src/data/imageAspect'
import { availableImageWidth } from '../src/data/imageAdvisory'

function article(): Record<string, any> {
  return structuredClone(fixtureDocuments.articles[0]!) as Record<string, any>
}

describe('image aspect helpers', () => {
  it('accepts standard, original and custom ratios', () => {
    for (const value of ['original', '16/10', '16/9', '3/2', '4/3', '1/1', '21/9', '1600/1001']) {
      expect(imageAspectSchema.safeParse(value).success, value).toBe(true)
      expect(isValidAspect(value), value).toBe(true)
    }
    for (const value of ['', '0/1', '16', 'abc', '16/0', '16/10/2', null, undefined]) {
      expect(imageAspectSchema.safeParse(value).success, String(value)).toBe(false)
    }
  })

  it('formats ratios and derives them from intrinsic dimensions', () => {
    expect(aspectCssValue('16/10')).toBe('16 / 10')
    expect(aspectCssValue('21/9')).toBe('21 / 9')
    expect(aspectCssValue('original')).toBeUndefined()
    expect(ratioFromDimensions(1600, 1000)).toBe('16/10')
    expect(ratioFromDimensions(1920, 1080)).toBe('16/9')
    expect(matchingAspectPreset(1200, 750)).toBe('16/10')
    expect(matchingAspectPreset(1200, 900)).toBe('4/3')
    expect(effectiveAspectValue(undefined, 1200, 800)).toBe('3/2')
    expect(effectiveAspectValue(undefined, 0, 0)).toBe('16/10')
    expect(effectiveAspectValue(undefined, 1200, 800, 'original')).toBe('original')
    expect(effectiveAspectValue('', 800, 1000, 'original')).toBe('original')
    expect(dimensionsSummary(1600, 1000)).toBe('1600 × 1000 px · 16:10')
  })

  it('computes the framed width advisory by fit mode and zoom', () => {
    expect(availableImageWidth({ width: 1600, height: 900, frameAspect: 16 / 10, fit: 'cover' })).toBe(1440)
    expect(availableImageWidth({ width: 1600, height: 900, frameAspect: 16 / 10, fit: 'contain' })).toBe(1600)
    expect(availableImageWidth({ width: 1600, height: 900, frameAspect: 16 / 10, fit: 'fill', zoom: 2 })).toBe(800)
    expect(availableImageWidth({ width: 800, height: 800, frameAspect: 1, fit: 'cover', zoom: 1.25 })).toBe(640)
  })

  it('keeps legacy covers using width/height and lets aspect override the frame', () => {
    const legacy = { width: 1200, height: 750 }
    expect(coverAspectStyle(legacy)).toEqual({ aspectRatio: '1200 / 750' })
    expect(coverAspectStyle({ width: 1200, height: 750, aspect: '1/1' })).toEqual({ aspectRatio: '1 / 1' })
    expect(coverAspectStyle({ width: 1600, height: 900, aspect: 'original' })).toEqual({ aspectRatio: '1600 / 900' })
    expect(coverAspectStyle({})).toBeUndefined()
  })

  it('applies body and gallery aspect rules with legacy fallbacks', () => {
    expect(frameAspectStyle({ width: 1200, height: 750 })).toEqual({ aspectRatio: '1200 / 750' })
    expect(frameAspectStyle({ width: 1200, height: 750, aspect: '16/9' })).toEqual({ aspectRatio: '16 / 9' })
    expect(frameAspectStyle({ width: 1200, height: 750, aspect: 'original' })).toEqual({ aspectRatio: '1200 / 750' })
    expect(frameAspectStyle({ width: 1200, height: 750 }, '4/3')).toEqual({ aspectRatio: '4 / 3' })
    expect(frameAspectStyle({}, 'original')).toBeUndefined()
  })

  it('accepts optional aspect fields on covers, images and galleries while legacy documents stay valid', () => {
    const legacy = article()
    expect(articleSchema.safeParse(legacy).success).toBe(true)

    const modern = article()
    modern.cover.aspect = '16/9'
    modern.cover.fit = 'contain'
    const blocks = modern.translations.es.blocks as Record<string, unknown>[]
    const footnotesIndex = blocks.findIndex((block) => block.type === 'footnotes')
    blocks.splice(footnotesIndex, 0,
      { type: 'image', src: '/images/blog/body.png', alt: 'Imagen', width: 1200, height: 800, aspect: '3/2', fit: 'none' },
      {
        type: 'gallery',
        aspect: '1/1',
        fit: 'fill',
        items: [
          { src: '/images/blog/a.png', alt: 'A', width: 800, height: 800 },
          { src: '/images/blog/b.png', alt: 'B', width: 800, height: 800 },
        ],
      },
    )
    expect(articleSchema.safeParse(modern).success).toBe(true)
    expect(articleSchema.safeParse({ ...modern, cover: { ...modern.cover, fit: 'stretch' } }).success).toBe(false)
  })

  it('supports the full object-fit vocabulary in the CMS and public classes', () => {
    expect([...imageFitValues]).toEqual(['cover', 'contain', 'fill', 'none', 'scale-down'])
    for (const option of IMAGE_FIT_OPTIONS) {
      expect(isImageFit(option.value)).toBe(true)
      expect(imageFitClass(option.value)).toMatch(/^object-/)
      expect(imageFitLabel(option.value)).toBe(option.label)
      expect(imageFitHint(option.value)).toBe(option.hint)
    }
    expect(isImageFit('stretch')).toBe(false)
    expect(imageFitClass('stretch', 'contain')).toBe('object-contain')
    expect(imageFitClass('scale-down')).toBe('object-scale-down')

    const project = structuredClone(fixtureDocuments.projects[0]!) as Record<string, any>
    project.media = {
      type: 'cover',
      light: '/images/projects/light.png',
      dark: '/images/projects/dark.png',
      alt: { es: 'Portada', en: 'Cover' },
      width: 1600,
      height: 1000,
      fit: 'contain',
    }
    expect(projectSchema.safeParse(project).success).toBe(true)
    project.media = { type: 'logo', src: '/images/projects/logo.png', width: 240, height: 240, fit: 'scale-down' }
    expect(projectSchema.safeParse(project).success).toBe(true)
  })
})
