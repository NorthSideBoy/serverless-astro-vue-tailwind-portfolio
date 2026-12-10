import { z } from 'zod'
import { schemaVersionSchema, timestampSchema, uuidSchema } from './primitives'

/**
 * Append-only administrative audit entries. `recordId` is the UUID of the
 * affected document; `recordIdLegacy` preserves a pre-migration identifier
 * when the audit row is older than the UUID schema.
 */
export const adminAuditSchema = z
  .object({
    id: uuidSchema,
    schemaVersion: schemaVersionSchema,
    action: z.string().min(1).max(40),
    collection: z.string().min(1).max(40),
    recordId: z.string().min(1).max(128),
    recordIdLegacy: z.string().min(1).max(128).optional(),
    actorUid: z.string().min(1).max(128),
    at: timestampSchema,
  })
  .strict()

export type AdminAuditDocument = z.infer<typeof adminAuditSchema>
