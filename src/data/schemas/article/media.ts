import { z } from 'zod'
import { fileAssetSchema, imageAssetSchema, imageFocusSchema, imageZoomSchema } from '../primitives'
import { IMAGE_ASPECT_CUSTOM_PATTERN } from '../../imageAspect'
import { imageFitValues } from '../../imageFit'
import { galleryColumns, imageDisplays } from './catalog'
import { linkHrefSchema } from './inline'

export const imageAspectSchema = z.union([
  z.enum(['original', '16/10', '16/9', '3/2', '4/3', '1/1', '4/5', '3/4']),
  z.string().regex(IMAGE_ASPECT_CUSTOM_PATTERN, 'Expected an image aspect ratio like 16/10'),
])

export type ImageAspect = z.infer<typeof imageAspectSchema>

/**
 * The only place that decides how article media is addressed.
 *
 * Firestore stores R2 object paths (`/images/...` and `/files/...`). The build
 * prefixes `PUBLIC_MEDIA_URL`; dynamic media is never copied into `public/`.
 */
export const assetSrcSchema = imageAssetSchema
export const fileAssetSrcSchema = fileAssetSchema

/**
 * Cover art belongs to the article, not to a translation, so its alt text is
 * localized. Body images live inside a translation and use a plain string.
 */
export const localizedAltSchema = z
  .object({
    es: z.string().min(1).max(500).optional(),
    en: z.string().min(1).max(500).optional(),
  })
  .strict()
  .refine((value) => Boolean(value.es || value.en), {
    message: 'Cover alt text needs at least one language',
  })

export const articleImageSchema = z
  .object({
    src: assetSrcSchema,
    darkSrc: assetSrcSchema.optional(),
    alt: z.string().min(1).max(500),
    caption: z.string().min(1).max(500).optional(),
    credit: z.string().min(1).max(300).optional(),
    href: linkHrefSchema.optional(),
    width: z.number().int().positive().max(20_000).optional(),
    height: z.number().int().positive().max(20_000).optional(),
    aspect: imageAspectSchema.optional(),
    fit: z.enum(imageFitValues).optional(),
    focus: imageFocusSchema.optional(),
    zoom: imageZoomSchema.optional(),
    darkFocus: imageFocusSchema.optional(),
    darkZoom: imageZoomSchema.optional(),
    display: z.enum(imageDisplays).optional(),
  })
  .strict()

export type ArticleImage = z.infer<typeof articleImageSchema>

export const galleryItemSchema = z
  .object({
    src: assetSrcSchema,
    darkSrc: assetSrcSchema.optional(),
    alt: z.string().min(1).max(500),
    caption: z.string().min(1).max(500).optional(),
    credit: z.string().min(1).max(300).optional(),
    width: z.number().int().positive().max(20_000).optional(),
    height: z.number().int().positive().max(20_000).optional(),
    focus: imageFocusSchema.optional(),
    zoom: imageZoomSchema.optional(),
    darkFocus: imageFocusSchema.optional(),
    darkZoom: imageZoomSchema.optional(),
  })
  .strict()

export const galleryColumnsSchema = z.union([
  z.literal(galleryColumns[0]),
  z.literal(galleryColumns[1]),
])
