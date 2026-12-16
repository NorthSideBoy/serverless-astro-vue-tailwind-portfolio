import { z } from 'zod'
import {
  documentMetaSchema,
  httpsUrlSchema,
  idSchema,
  imageAssetSchema,
  imageFocusSchema,
  imageZoomSchema,
  localeSchema,
  orderSchema,
  slugSchema,
  timestampSchema,
  uuidSchema,
} from './primitives'

export const identityProviderSchema = z.enum(['Google', 'Microsoft', 'GitHub'])
export type IdentityProvider = z.infer<typeof identityProviderSchema>

/**
 * Firestore stores `createdAt`/`updatedAt` as Timestamps. Fixtures use ISO
 * strings so the build can be exercised without Firestore.
 */
export const reviewTimestampSchema = timestampSchema
export type ReviewTimestamp = z.infer<typeof reviewTimestampSchema>

/** The document ID is a UUID; `authorUid` is the Firebase Auth identity. */
export const reviewIdSchema = uuidSchema

/** Public, non-identifying anchor used by `#review-...` links. */
export const reviewAnchorIdSchema = slugSchema.max(40)

export const reviewSourceSchema = z.enum(['visitor', 'editorial'])

export const reviewAuthorDocumentSchema = z
  .object({
    provider: identityProviderSchema,
    name: z.string().min(1).max(80),
    /** Public contact shown on the approved review card. */
    email: z.email().max(254),
    /** Editorial R2 asset. Visitor reviews use `photoUrl`. */
    photo: imageAssetSchema.optional(),
    /** Non-destructive framing for the editorial photo, shown in the circular avatar. */
    photoFocus: imageFocusSchema.optional(),
    photoZoom: imageZoomSchema.optional(),
    photoUrl: httpsUrlSchema.max(4096)
      .refine(
        (value) => /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(value),
        'Google profile photos must use a googleusercontent.com URL',
      )
      .nullable()
      .optional(),
    roles: z.array(z.string().min(2).max(60)).min(1).max(3),
  })
  .strict()

export const reviewSchema = documentMetaSchema
  .extend({
    anchorId: reviewAnchorIdSchema,
    source: reviewSourceSchema,
    authorUid: idSchema.nullable(),
    approved: z.boolean(),
    order: orderSchema.optional(),
    locale: localeSchema,
    author: reviewAuthorDocumentSchema,
    quote: z.string().min(40).max(400),
    experienceIds: z.array(uuidSchema).max(3),
    projectIds: z.array(uuidSchema).max(3),
  })
  .strict()
  .superRefine((review, context) => {
    if (review.source === 'visitor') {
      if (!review.authorUid) {
        context.addIssue({
          code: 'custom',
          path: ['authorUid'],
          message: 'Visitor reviews require an author UID',
        })
      }
    } else if (review.authorUid !== null) {
      context.addIssue({
        code: 'custom',
        path: ['authorUid'],
        message: 'Editorial reviews cannot claim an author UID',
      })
    }

    if (new Set(review.experienceIds).size !== review.experienceIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['experienceIds'],
        message: 'Experience references cannot contain duplicates',
      })
    }

    if (new Set(review.projectIds).size !== review.projectIds.length) {
      context.addIssue({
        code: 'custom',
        path: ['projectIds'],
        message: 'Project references cannot contain duplicates',
      })
    }

    if (review.experienceIds.length + review.projectIds.length > 3) {
      context.addIssue({
        code: 'custom',
        path: ['experienceIds'],
        message: 'A review can link to at most three records',
      })
    }
  })

export type ReviewDocument = z.infer<typeof reviewSchema>
