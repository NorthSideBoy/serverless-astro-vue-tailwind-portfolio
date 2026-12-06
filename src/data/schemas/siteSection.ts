import { z } from 'zod'
import { richTextSchema, sectionProseBlockSchema } from './sectionProse'

export const sectionIds = [
  'hero',
  'about',
  'services',
  'skills',
  'stack',
  'experience',
  'projects',
  'education',
  'certifications',
  'blog',
  'reviews',
  'contact',
] as const

export type SectionId = (typeof sectionIds)[number]

export const sectionIdSchema = z.enum(sectionIds)

const requiredText = z.string().min(1)
const metaTitle = z.string().min(1).max(80)
const metaDescription = z.string().min(1).max(160)

const headerCopySchema = z
  .object({
    eyebrow: requiredText.max(80),
    title: requiredText.max(120),
    lead: richTextSchema(1200),
  })
  .strict()

const statSchema = z
  .object({
    value: requiredText.max(20),
    label: requiredText.max(80),
  })
  .strict()

const heroCopySchema = z
  .object({
    eyebrow: requiredText.max(80),
    statement: richTextSchema(240),
    primary: requiredText.max(60),
    secondary: requiredText.max(60),
    stats: z.array(statSchema).length(2),
  })
  .strict()

const factSchema = z
  .object({
    label: requiredText.max(80),
    value: requiredText.max(240),
  })
  .strict()

const aboutRoleSchema = z
  .object({
    title: requiredText.max(120),
    description: richTextSchema(240),
  })
  .strict()

const aboutCopySchema = z
  .object({
    eyebrow: requiredText.max(80),
    title: requiredText.max(80),
    titleAccent: requiredText.max(80),
    recordLabel: requiredText.max(80),
    body: z.array(sectionProseBlockSchema).min(1).max(12),
    facts: z.array(factSchema).min(1).max(8),
    rolesLabel: requiredText.max(80),
    roles: z.array(aboutRoleSchema).min(1).max(8),
  })
  .strict()

const serviceItemSchema = z
  .object({
    title: requiredText.max(120),
    description: richTextSchema(1200),
    scope: z.array(requiredText.max(60)).max(6),
  })
  .strict()

const servicesCopySchema = headerCopySchema
  .extend({
    primaryLabel: requiredText.max(80),
    complementaryLabel: requiredText.max(80),
    ctaAction: requiredText.max(80),
    primary: z.array(serviceItemSchema).min(1).max(6),
    complementary: z.array(serviceItemSchema).min(1).max(8),
  })
  .strict()

const skillAreaSchema = z
  .object({
    label: requiredText.max(80),
    detail: requiredText.max(80),
    decision: requiredText.max(160),
    what: richTextSchema(1200),
  })
  .strict()

const skillPracticeSchema = z
  .object({
    label: requiredText.max(80),
    what: richTextSchema(240),
  })
  .strict()

const skillsCopySchema = headerCopySchema
  .extend({
    areasLabel: requiredText.max(80),
    areasAction: requiredText.max(80),
    practicesLabel: requiredText.max(80),
    closeAction: requiredText.max(80),
    areas: z.array(skillAreaSchema).length(5),
    practices: z.array(skillPracticeSchema).length(3),
  })
  .strict()

const stackCopySchema = headerCopySchema
  .extend({
    technologiesLabel: requiredText.max(40),
    areasLabel: requiredText.max(40),
    coreLabel: requiredText.max(40),
  })
  .strict()

const experienceCopySchema = headerCopySchema
  .extend({
    cv: requiredText.max(60),
    reviewLabel: requiredText.max(60),
    reviewsLabel: requiredText.max(60),
    projectLabel: requiredText.max(60),
    projectsLabel: requiredText.max(60),
  })
  .strict()

const indexCopySchema = z
  .object({
    eyebrow: requiredText.max(80),
    title: requiredText.max(120),
    lead: richTextSchema(1200),
    meta: z
      .object({
        title: metaTitle,
        description: metaDescription,
      })
      .strict(),
  })
  .strict()

const projectsCopySchema = headerCopySchema
  .extend({
    more: z
      .object({
        eyebrow: requiredText.max(80),
        title: requiredText.max(120),
        lead: richTextSchema(1200),
      })
      .strict(),
    index: indexCopySchema,
  })
  .strict()

const blogCopySchema = headerCopySchema
  .extend({
    index: indexCopySchema,
  })
  .strict()

const contactCopySchema = headerCopySchema
  .extend({
    question: requiredText.max(240),
    paragraph: richTextSchema(1200),
    badges: z.array(requiredText.max(60)).min(1).max(6),
  })
  .strict()

export const sectionCopySchemas = {
  hero: heroCopySchema,
  about: aboutCopySchema,
  services: servicesCopySchema,
  skills: skillsCopySchema,
  stack: stackCopySchema,
  experience: experienceCopySchema,
  projects: projectsCopySchema,
  education: headerCopySchema,
  certifications: headerCopySchema,
  blog: blogCopySchema,
  reviews: headerCopySchema,
  contact: contactCopySchema,
} as const

export type SectionCopySchemas = typeof sectionCopySchemas

export type SectionCopy<K extends SectionId> = z.infer<(typeof sectionCopySchemas)[K]>

function sectionDocumentSchema<K extends SectionId>(id: K, copy: SectionCopySchemas[K]) {
  return z
    .object({
      id: z.literal(id),
      copy: z
        .object({
          es: copy,
          en: copy,
        })
        .strict(),
    })
    .strict()
}

export const siteSectionSchema = z.discriminatedUnion('id', [
  sectionDocumentSchema('hero', sectionCopySchemas.hero),
  sectionDocumentSchema('about', sectionCopySchemas.about),
  sectionDocumentSchema('services', sectionCopySchemas.services),
  sectionDocumentSchema('skills', sectionCopySchemas.skills),
  sectionDocumentSchema('stack', sectionCopySchemas.stack),
  sectionDocumentSchema('experience', sectionCopySchemas.experience),
  sectionDocumentSchema('projects', sectionCopySchemas.projects),
  sectionDocumentSchema('education', sectionCopySchemas.education),
  sectionDocumentSchema('certifications', sectionCopySchemas.certifications),
  sectionDocumentSchema('blog', sectionCopySchemas.blog),
  sectionDocumentSchema('reviews', sectionCopySchemas.reviews),
  sectionDocumentSchema('contact', sectionCopySchemas.contact),
])

export type SiteSectionDocument = z.infer<typeof siteSectionSchema>

export type SiteSections = {
  [K in SectionId]: {
    es: SectionCopy<K>
    en: SectionCopy<K>
  }
}
