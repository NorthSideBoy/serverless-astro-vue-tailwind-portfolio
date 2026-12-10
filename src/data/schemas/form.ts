import { z } from 'zod'
import {
  localeSchema,
  schemaVersionSchema,
  timestampSchema,
  uuidSchema,
} from './primitives'

/**
 * The persisted contact message. The browser only creates these documents;
 * the administrator may list and delete them. `senderUid`, `name` and `email`
 * come from the verified Google session, never from form inputs.
 */
export const contactMessageDocumentSchema = z
  .object({
    id: uuidSchema,
    schemaVersion: schemaVersionSchema,
    senderUid: z.string().min(1).max(128),
    name: z.string().min(1).max(80),
    email: z.email().max(254),
    subject: z.string().min(3).max(120),
    message: z.string().min(10).max(2000),
    locale: localeSchema,
    createdAt: timestampSchema,
  })
  .strict()

export type ContactMessageDocument = z.infer<typeof contactMessageDocumentSchema>
