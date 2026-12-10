import { z } from 'zod'
import {
  documentMetaSchema,
  httpsUrlSchema,
  orderSchema,
  slugSchema,
  yearMonthSchema,
} from './primitives'

export const certificationSchema = documentMetaSchema
  .extend({
    slug: slugSchema,
    credentialId: z.string().min(1).max(128),
    order: orderSchema,
    title: z.string().min(1),
    provider: z.string().min(1),
    issuedMonth: yearMonthSchema,
    href: httpsUrlSchema,
  })
  .strict()

export type CertificationDocument = z.infer<typeof certificationSchema>
export type CertificationEntry = Omit<CertificationDocument, 'id'> & {
  date: { es: string; en: string }
}
