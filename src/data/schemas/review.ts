import { z } from 'zod'
import { REVIEW_LIMITS } from '../reviewLimits'
import { isGooglePhotoUrl } from '../reviewPhoto'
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
    photoUrl: httpsUrlSchema.max(REVIEW_LIMITS.photoUrlMax)
      .refine(
        (value) => isGooglePhotoUrl(value),
        'Google profile photos must use a googleusercontent.com URL',
      )
      .nullable()
      .optional(),
    roles: z.array(z.string().min(REVIEW_LIMITS.roleMin).max(REVIEW_LIMITS.roleMax))
      .min(1)
      .max(REVIEW_LIMITS.rolesMax),
  })
  .strict()

export const reviewSchema = documentMetaSchema
  .extend({
    anchorId: reviewAnchorIdSchema,
    source: reviewSourceSchema,
    authorUid: idSchema.nullable(),
    approved: z.boolean(),
    order: orderSchema.optional(),
    rating: z.number().int().min(REVIEW_LIMITS.ratingMin).max(REVIEW_LIMITS.ratingMax),
    locale: localeSchema,
    author: reviewAuthorDocumentSchema,
    quote: z.string().min(REVIEW_LIMITS.quoteMin).max(REVIEW_LIMITS.quoteMax),
    experienceIds: z.array(uuidSchema).max(REVIEW_LIMITS.relationsMax),
    projectIds: z.array(uuidSchema).max(REVIEW_LIMITS.relationsMax),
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

    if (review.experienceIds.length + review.projectIds.length > REVIEW_LIMITS.relationsMax) {
      context.addIssue({
        code: 'custom',
        path: ['experienceIds'],
        message: `A review can link to at most ${REVIEW_LIMITS.relationsMax} records`,
      })
    }
  })

export type ReviewDocument = z.infer<typeof reviewSchema>
