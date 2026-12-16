import { describe, expect, it } from 'vitest'
import { fixtureDocuments } from '../src/lib/server/fixtures'
import { articleSchema } from '../src/data/schemas/article/document'
import { reviewSchema } from '../src/data/schemas/review'
import { projectSchema } from '../src/data/schemas/project'
import { toPublicTestimonial } from '../src/data/mappers'
import { normalizeDraft } from '../src/components/admin/lib/factories'
import { buildPreviewModel, normalizePreviewRecords } from '../src/components/admin/vue/preview/previewModel'
import {
  IMAGE_FOCUS_DEFAULT,
  IMAGE_ZOOM_DEFAULT,
  clampFocusCoordinate,
  clampImageZoom,
  hasCustomImageFocus,
  imageFocusStyle,
  isImageFocus,
  isImageZoom,
  normalizeImageFocus,
  normalizeImageZoom,
} from '../src/data/imageFocus'
import { IMAGE_ASPECT_PRESETS, aspectValueForRatio, dimensionsSummary, isValidAspect, matchingAspectPreset } from '../src/data/imageAspect'
import { IMAGE_FIT_ADVANCED_OPTIONS, IMAGE_FIT_PRIMARY_OPTIONS } from '../src/data/imageFit'

function article(): Record<string, any> {
  return structuredClone(fixtureDocuments.articles[0]!) as Record<string, any>
}

function project(): Record<string, any> {
  return structuredClone(fixtureDocuments.projects[0]!) as Record<string, any>
}

describe('image focus helpers', () => {
  it('normalizes focus and zoom values safely', () => {
    expect(isImageFocus(IMAGE_FOCUS_DEFAULT)).toBe(true)
    expect(isImageFocus({ x: 0, y: 100 })).toBe(true)
    expect(isImageFocus({ x: 101, y: 50 })).toBe(false)
    expect(isImageFocus({ x: 50 })).toBe(false)
    expect(isImageFocus({ x: '50', y: 50 })).toBe(false)
    expect(isImageZoom(1)).toBe(true)
    expect(isImageZoom(3)).toBe(true)
    expect(isImageZoom(0.5)).toBe(false)
    expect(isImageZoom(4)).toBe(false)

    expect(normalizeImageFocus({ x: 150, y: -20 })).toEqual({ x: 100, y: 0 })
    expect(normalizeImageFocus('invalid')).toEqual(IMAGE_FOCUS_DEFAULT)
    expect(normalizeImageZoom(2.345)).toBe(2.35)
    expect(normalizeImageZoom(9)).toBe(IMAGE_ZOOM_DEFAULT)
    expect(clampFocusCoordinate(Number.NaN)).toBe(50)
    expect(clampImageZoom(2.4)).toBe(2.4)
    expect(hasCustomImageFocus({ x: 50, y: 50 })).toBe(false)
    expect(hasCustomImageFocus({ x: 40, y: 50 })).toBe(true)
  })

  it('builds CSS that keeps the focal point fixed while zooming', () => {
    expect(imageFocusStyle(undefined, undefined)).toEqual({})
    expect(imageFocusStyle({ x: 50, y: 50 }, 1)).toEqual({})
    expect(imageFocusStyle({ x: 25, y: 75 }, 1)).toEqual({ objectPosition: '25% 75%' })
    expect(imageFocusStyle({ x: 25, y: 75 }, 2)).toEqual({
      objectPosition: '25% 75%',
      transform: 'scale(2)',
      transformOrigin: '25% 75%',
    })
    expect(imageFocusStyle({ x: 50, y: 50 }, 2)).toEqual({
      transform: 'scale(2)',
      transformOrigin: '50% 50%',
    })
  })
})

describe('image framing schemas', () => {
  it('accepts optional focus and zoom fields across image-bearing documents', () => {
    const legacyArticle = article()
    expect(articleSchema.safeParse(legacyArticle).success).toBe(true)

    const modern = article()
    modern.cover.focus = { x: 30, y: 70 }
    modern.cover.zoom = 1.5
    modern.cover.darkFocus = { x: 60, y: 40 }
    modern.cover.darkZoom = 2
    const blocks = modern.translations.es.blocks as Record<string, any>[]
    const footnotesIndex = blocks.findIndex((block) => block.type === 'footnotes')
    blocks.splice(footnotesIndex, 0,
      {
        type: 'image',
        src: '/images/blog/body.png',
        alt: 'Imagen',
        width: 1200,
        height: 800,
        focus: { x: 10, y: 20 },
        zoom: 1.25,
        darkFocus: { x: 80, y: 90 },
        darkZoom: 3,
      },
      {
        type: 'gallery',
        items: [
          { src: '/images/blog/a.png', alt: 'A', focus: { x: 50, y: 50 }, zoom: 1 },
          { src: '/images/blog/b.png', alt: 'B', darkFocus: { x: 20, y: 80 }, darkZoom: 1.5 },
        ],
      },
    )
    expect(articleSchema.safeParse(modern).success).toBe(true)

    const badFocus = article()
    badFocus.cover.focus = { x: 120, y: 50 }
    expect(articleSchema.safeParse(badFocus).success).toBe(false)

    const badZoom = article()
    badZoom.cover.zoom = 4
    expect(articleSchema.safeParse(badZoom).success).toBe(false)

    const projectDoc = project()
    projectDoc.media = {
      type: 'cover',
      light: '/images/projects/light.png',
      dark: '/images/projects/dark.png',
      alt: { es: 'Portada', en: 'Cover' },
      width: 1600,
      height: 1000,
      focus: { x: 40, y: 60 },
      zoom: 2,
      darkFocus: { x: 55, y: 45 },
      darkZoom: 1.4,
    }
    expect(projectSchema.safeParse(projectDoc).success).toBe(true)
    projectDoc.media = {
      type: 'logo',
      src: '/images/projects/logo.png',
      width: 240,
      height: 240,
      focus: { x: 50, y: 50 },
      zoom: 1.2,
    }
    expect(projectSchema.safeParse(projectDoc).success).toBe(true)
  })

  it('keeps review photo framing for editorials and out of visitor public output', () => {
    const editorial = structuredClone(fixtureDocuments.reviews.find((row) => row.source === 'editorial')!)
    const parsed = reviewSchema.parse({
      ...editorial,
      author: {
        ...editorial.author,
        photo: '/images/reviews/editorial.jpg',
        photoFocus: { x: 35, y: 65 },
        photoZoom: 1.6,
      },
    })
    const mapped = toPublicTestimonial(parsed)
    expect(mapped.author.photoFocus).toEqual({ x: 35, y: 65 })
    expect(mapped.author.photoZoom).toBe(1.6)

    const visitor = structuredClone(fixtureDocuments.reviews.find((row) => row.source === 'visitor')!)
    const visitorParsed = reviewSchema.parse({
      ...visitor,
      author: {
        ...visitor.author,
        photoFocus: { x: 10, y: 10 },
        photoZoom: 2,
      },
    })
    const visitorMapped = toPublicTestimonial(visitorParsed)
    expect(visitorMapped.author.photoFocus).toBeUndefined()
    expect(visitorMapped.author.photoZoom).toBeUndefined()
  })

  it('preserves framing fields when normalizing project drafts in the CMS', () => {
    const draft = normalizeDraft('projects', {
      ...project(),
      media: {
        type: 'cover',
        light: '/images/projects/light.png',
        dark: '/images/projects/dark.png',
        alt: { es: 'Portada', en: 'Cover' },
        width: 1600,
        height: 1000,
        fit: 'cover',
        focus: { x: 30, y: 70 },
        zoom: 1.75,
        darkFocus: { x: 60, y: 40 },
        darkZoom: 1.25,
      },
    }) as Record<string, any>
    expect(draft.media.focus).toEqual({ x: 30, y: 70 })
    expect(draft.media.zoom).toBe(1.75)
    expect(draft.media.darkFocus).toEqual({ x: 60, y: 40 })
    expect(draft.media.darkZoom).toBe(1.25)
  })

  it('forwards framing fields to the admin preview models', () => {
    const collections = ['siteSettings', 'siteSections', 'stackGroups', 'technologies', 'experience', 'projects', 'education', 'certifications', 'articles', 'reviews'] as const
    const rows = (name: typeof collections[number]) => (fixtureDocuments[name] as Record<string, unknown>[]).map((data) => ({ id: String(data.id), data }))
    const base = normalizePreviewRecords(Object.fromEntries(collections.map((name) => [name, rows(name)])) as never)
    const draftProject = {
      ...project(),
      media: {
        type: 'cover',
        light: '/images/projects/light.png',
        dark: '/images/projects/dark.png',
        alt: { es: 'Portada', en: 'Cover' },
        width: 1600,
        height: 1000,
        focus: { x: 25, y: 75 },
        zoom: 1.5,
        darkFocus: { x: 60, y: 40 },
        darkZoom: 2,
      },
    } as Record<string, any>
    const projectModel = buildPreviewModel(base, {
      collection: 'projects',
      id: String(draftProject.id),
      data: draftProject,
    })
    const projectPreview = projectModel.projects.find((entry) => entry.id === draftProject.id)!
    expect(projectPreview.media).toMatchObject({
      type: 'cover',
      focus: { x: 25, y: 75 },
      zoom: 1.5,
      darkFocus: { x: 60, y: 40 },
      darkZoom: 2,
    })

    const editorial = fixtureDocuments.reviews.find((row) => row.source === 'editorial')!
    const draftReview = {
      ...structuredClone(editorial),
      author: {
        ...editorial.author,
        photo: '/images/reviews/editorial.jpg',
        photoFocus: { x: 35, y: 65 },
        photoZoom: 1.6,
      },
    }
    const reviewModel = buildPreviewModel(base, {
      collection: 'reviews',
      id: String(draftReview.id),
      data: draftReview,
    })
    const testimonialPreview = reviewModel.reviews.find((entry) => entry.anchorId === editorial.anchorId)!
    expect(testimonialPreview.author.photoFocus).toEqual({ x: 35, y: 65 })
    expect(testimonialPreview.author.photoZoom).toBe(1.6)
  })
})

describe('image framing UI vocabulary', () => {
  it('includes portrait presets and resolves swapped ratios', () => {
    expect(IMAGE_ASPECT_PRESETS.map((preset) => preset.value)).toContain('4/5')
    expect(IMAGE_ASPECT_PRESETS.map((preset) => preset.value)).toContain('3/4')
    expect(matchingAspectPreset(800, 1000)).toBe('4/5')
    expect(aspectValueForRatio(4, 3)).toBe('4/3')
    expect(aspectValueForRatio(3, 4)).toBe('3/4')
    expect(aspectValueForRatio(10, 16)).toBe('5/8')
    expect(aspectValueForRatio(10, 16)).not.toBeNull()
    expect(isValidAspect(aspectValueForRatio(10, 16)!)).toBe(true)
    expect(dimensionsSummary(1600, 1000)).toBe('1600 × 1000 px · 16:10')
    expect(dimensionsSummary(1200, 630)).toBe('1200 × 630 px · 1.90:1')
  })

  it('keeps everyday fit choices primary and CSS-only modes advanced', () => {
    expect(IMAGE_FIT_PRIMARY_OPTIONS.map((option) => option.value)).toEqual(['cover', 'contain'])
    expect(IMAGE_FIT_ADVANCED_OPTIONS.map((option) => option.value)).toEqual(['fill', 'none', 'scale-down'])
  })
})
