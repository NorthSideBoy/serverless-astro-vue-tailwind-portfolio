import { z } from 'zod'
import { schemaVersionSchema, timestampSchema, uuidSchema } from './primitives'

/** Append-only administrative audit entries for the affected document. */
export const adminAuditSchema = z
  .object({
    id: uuidSchema,
    schemaVersion: schemaVersionSchema,
    action: z.string().min(1).max(40),
    collection: z.string().min(1).max(40),
    recordId: z.string().min(1).max(128),
    actorUid: z.string().min(1).max(128),
    at: timestampSchema,
  })
  .strict()

export type AdminAuditDocument = z.infer<typeof adminAuditSchema>
