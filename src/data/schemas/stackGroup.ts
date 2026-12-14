import { z } from 'zod'
import { documentMetaSchema, localizedSchema, orderSchema } from './primitives'

export const stackGroupSchema = documentMetaSchema
  .extend({
    order: orderSchema,
    name: localizedSchema,
    description: localizedSchema,
  })
  .strict()

export type StackGroup = z.infer<typeof stackGroupSchema>
