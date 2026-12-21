import { z } from 'zod'
import { CONTACT_LIMITS } from '../contactLimits'
import { isGooglePhotoUrl, REVIEW_PHOTO_URL_MAX } from '../reviewPhoto'
import {
  httpsUrlSchema,
  localeSchema,
  schemaVersionSchema,
  timestampSchema,
  uuidSchema,
} from './primitives'

/**
 * The persisted contact message. The browser only creates these documents;
 * the administrator may list and delete them. `senderUid`, `name`, `email`
 * and `photoUrl` come from the verified Google session, never from form inputs.
 */
export const contactMessageDocumentSchema = z
  .object({
    id: uuidSchema,
    schemaVersion: schemaVersionSchema,
    senderUid: z.string().min(1).max(128),
    name: z.string().min(CONTACT_LIMITS.nameMin).max(CONTACT_LIMITS.nameMax),
    email: z.email().max(CONTACT_LIMITS.emailMax),
    /** Google account avatar; older messages may not carry it. */
    photoUrl: httpsUrlSchema.max(REVIEW_PHOTO_URL_MAX)
      .refine(
        (value) => isGooglePhotoUrl(value),
        'Google profile photos must use a googleusercontent.com URL',
      )
      .nullable()
      .optional(),
    subject: z.string().min(CONTACT_LIMITS.subjectMin).max(CONTACT_LIMITS.subjectMax),
    message: z.string().min(CONTACT_LIMITS.messageMin).max(CONTACT_LIMITS.messageMax),
    locale: localeSchema,
    createdAt: timestampSchema,
  })
  .strict()

export type ContactMessageDocument = z.infer<typeof contactMessageDocumentSchema>
