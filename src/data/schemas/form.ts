import { z } from 'zod'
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
    name: z.string().min(1).max(80),
    email: z.email().max(254),
    /** Google account avatar; older messages may not carry it. */
    photoUrl: httpsUrlSchema.max(4096)
      .refine(
        (value) => /^https:\/\/[a-z0-9-]+\.googleusercontent\.com\//.test(value),
        'Google profile photos must use a googleusercontent.com URL',
      )
      .nullable()
      .optional(),
    subject: z.string().min(3).max(120),
    message: z.string().min(10).max(2000),
    locale: localeSchema,
    createdAt: timestampSchema,
  })
  .strict()

export type ContactMessageDocument = z.infer<typeof contactMessageDocumentSchema>
