import { z } from 'zod'
import { authorSchema } from './author'
import { httpsUrlSchema } from './primitives'

const localizedText = z
  .object({
    es: z.string().min(1).max(240),
    en: z.string().min(1).max(240),
  })
  .strict()

const metaTitle = z
  .object({
    es: z.string().min(1).max(80),
    en: z.string().min(1).max(80),
  })
  .strict()

const metaDescription = z
  .object({
    es: z.string().min(1).max(160),
    en: z.string().min(1).max(160),
  })
  .strict()

export const socialLinkSchema = z
  .object({
    label: z.string().min(1).max(40),
    href: httpsUrlSchema,
  })
  .strict()

export const siteSettingsSchema = z
  .object({
    id: z.literal('main'),
    identity: z
      .object({
        personName: z.string().min(1).max(120),
        alternateName: z.string().min(1).max(120),
        role: z.string().min(1).max(120),
        jobTitle: z.string().min(1).max(160),
        availability: localizedText,
      })
      .strict(),
    contact: z
      .object({
        email: z.email().max(254),
        phone: z.string().min(1).max(40),
        whatsapp: z.string().regex(/^\d{8,15}$/, 'Use the international number without + or spaces'),
        socials: z.array(socialLinkSchema).min(1).max(8),
      })
      .strict(),
    location: z
      .object({
        label: localizedText,
        short: z.string().min(1).max(80),
        locality: z.string().min(1).max(120),
        country: z.string().length(2),
        timezone: z.string().min(1).max(40),
      })
      .strict(),
    author: authorSchema,
    footer: z
      .object({
        tagline: localizedText,
        meta: z.string().min(1).max(80),
        copyright: localizedText,
      })
      .strict(),
    seo: z
      .object({
        title: metaTitle,
        description: metaDescription,
        ogImageAlt: localizedText,
      })
      .strict(),
  })
  .strict()

export type SiteSettings = z.infer<typeof siteSettingsSchema>
