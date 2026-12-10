import { z } from 'zod'
import { documentMetaSchema, localizedSchema, orderSchema, slugSchema } from './primitives'

export const stackGroupSchema = documentMetaSchema
  .extend({
    slug: slugSchema,
    order: orderSchema,
    name: localizedSchema,
    description: localizedSchema,
  })
  .strict()

export type StackGroup = z.infer<typeof stackGroupSchema>
