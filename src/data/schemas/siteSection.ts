import { z } from 'zod'
import { documentMetaSchema, fileAssetSchema } from './primitives'
import { richTextSchema, sectionProseBlockSchema } from './sectionProse'
import { technologyReferenceSchema } from './technology'

export const sectionIds = [
  'hero',
  'about',
  'services',
  'skills',
  'stack',
  'ai',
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

const requiredText = z.string().trim().min(1)
const short = z.string().trim().max(80)
const action = short.optional()
const selected = z.boolean().optional()
const singleSelection = (rows: { selected?: boolean }[]) => rows.filter(row => row.selected).length <= 1
const selectionMessage = 'Selecciona un único elemento.'
export const aboutTitleLimit = 162
export const practiceIcons = ['shield-check', 'plug', 'circle-check', 'layers', 'code', 'link'] as const
const hidden = z.array(z.enum(['lead', 'more.lead', 'index.lead', 'stats', 'facts', 'roles',
  'complementary', 'practices', 'question', 'paragraph', 'badges', 'closing', 'formDescription', 'cv',
  'integrationsLead'])).max(16).optional()
const metaTitle = requiredText.max(80)
const metaDescription = requiredText.max(160)

const headerCopySchema = z
  .object({
    hidden,
    eyebrow: short.default(''),
    title: requiredText.max(120),
    lead: richTextSchema(1200, true).default([]),
  })
  .strict()

const statSchema = z
  .object({
    selected,
    value: requiredText.max(20),
    label: requiredText.max(80),
  })
  .strict()

const heroCopySchema = z
  .object({
    hidden,
    eyebrow: short.default(''),
    projectsAction: action,
    contactAction: action,
    statement: richTextSchema(240),
    stats: z.array(statSchema).max(2).refine(singleSelection, selectionMessage).default([]),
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
    hidden,
    eyebrow: short.default(''),
    title: requiredText.max(aboutTitleLimit),
    factsTitle: action,
    rolesTitle: action,
    projectsAction: action,
    contactAction: action,
    body: z.array(sectionProseBlockSchema).min(1).max(12).refine(
      blocks => blocks.some(block => block.type !== 'divider'), 'Añade contenido a la biografía.'),
    facts: z.array(factSchema).max(8).default([]),
    roles: z.array(aboutRoleSchema).max(8).default([]),
  })
  .strict()

const serviceItemSchema = z
  .object({
    title: requiredText.max(120),
    description: richTextSchema(1200),
    scope: z.array(requiredText.max(60)).max(6).default([]),
  })
  .strict()

const servicesCopySchema = headerCopySchema
  .extend({
    primaryLabel: short.default(''),
    complementaryLabel: short.default(''),
    ctaAction: short.default(''),
    primary: z.array(serviceItemSchema).min(1).max(6),
    complementary: z.array(serviceItemSchema).max(8).default([]),
  })
  .strict()

const skillAreaSchema = z
  .object({
    selected,
    label: requiredText.max(80),
    detail: short.default(''),
    decision: requiredText.max(160),
    what: richTextSchema(1200),
  })
  .strict()

const skillPracticeSchema = z
  .object({
    icon: z.enum(practiceIcons).optional(),
    label: requiredText.max(80),
    what: richTextSchema(240),
  })
  .strict()

const skillsCopySchema = headerCopySchema
  .extend({
    areasTitle: action,
    practicesTitle: action,
    projectsAction: action,
    areas: z.array(skillAreaSchema).min(2).max(5).refine(singleSelection, selectionMessage),
    practices: z.array(skillPracticeSchema).max(4).default([]),
  })
  .strict()

const indexCopySchema = z
  .object({
    eyebrow: short.default(''),
    title: requiredText.max(120),
    lead: richTextSchema(1200, true).default([]),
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
    viewAction: action,
    more: z
      .object({
        eyebrow: short.default(''),
        title: requiredText.max(120),
        lead: richTextSchema(1200, true).default([]),
      })
      .strict(),
    index: indexCopySchema,
  })
  .strict()

const blogCopySchema = headerCopySchema
  .extend({
    viewAction: action,
    index: indexCopySchema,
  })
  .strict()

const contactCopySchema = headerCopySchema
  .extend({
    question: z.string().trim().max(240).default(''),
    paragraph: richTextSchema(1200, true).default([]),
    badges: z.array(requiredText.max(60)).max(6).default([]),
    formTitle: action,
    formDescription: z.string().trim().max(360).optional(),
  })
  .strict()

const recordCopySchema = headerCopySchema.extend({ closing: richTextSchema(600, true).optional() })
const aiMethodSchema = z
  .object({
    title: requiredText.max(120),
    description: richTextSchema(600),
    tech: z.array(technologyReferenceSchema).max(20).optional(),
  })
  .strict()
  .superRefine((item, context) => {
    if (item.tech && new Set(item.tech.map(reference => reference.id)).size !== item.tech.length) {
      context.addIssue({
        code: 'custom',
        path: ['tech'],
        message: 'Technology references cannot contain duplicates',
      })
    }
  })

export const sectionCopySchemas = {
  hero: heroCopySchema,
  about: aboutCopySchema,
  services: servicesCopySchema,
  skills: skillsCopySchema,
  stack: headerCopySchema,
  ai: headerCopySchema.extend({
    methodTitle: requiredText.max(120),
    method: z.array(aiMethodSchema).min(1).max(8),
    integrationsTitle: requiredText.max(120),
    integrationsLead: richTextSchema(600, true).default([]),
    integrations: z.array(z.object({
      title: requiredText.max(100),
      description: richTextSchema(420),
    }).strict()).min(1).max(8),
    contactAction: short.default(''),
  }),
  experience: recordCopySchema.extend({
    cvAction: action,
    cvFile: fileAssetSchema.refine(path => /\.pdf$/i.test(path), 'Elige un archivo PDF.').optional(),
  }),
  projects: projectsCopySchema,
  education: recordCopySchema,
  certifications: recordCopySchema,
  blog: blogCopySchema,
  reviews: headerCopySchema.extend({
    inviteTitle: z.string().trim().max(160).optional(),
    inviteBody: z.string().trim().max(600).optional(),
    inviteAction: action,
    index: indexCopySchema,
  }),
  contact: contactCopySchema,
} as const

export type SectionCopySchemas = typeof sectionCopySchemas

export type SectionCopy<K extends SectionId> = z.infer<(typeof sectionCopySchemas)[K]>

function localizedCopySchema<K extends SectionId>(sectionId: K, copy: SectionCopySchemas[K]) {
  return z
    .object({
      sectionId: z.literal(sectionId),
      copy: z
        .object({
          es: copy,
          en: copy,
        })
        .strict(),
    })
    .strict()
}

type PayloadSchemaTuple<A extends readonly SectionId[]> = A extends readonly [
  infer Head extends SectionId,
  ...infer Tail extends SectionId[],
]
  ? [ReturnType<typeof localizedCopySchema<Head>>, ...PayloadSchemaTuple<Tail>]
  : []

function localizedSchemaTuple<A extends readonly SectionId[]>(ids: A): PayloadSchemaTuple<A> {
  return ids.map((id) => localizedCopySchema(id, sectionCopySchemas[id])) as unknown as PayloadSchemaTuple<A>
}

/** The editable payload without persistence metadata. */
export const siteSectionPayloadSchema = z.discriminatedUnion(
  'sectionId',
  localizedSchemaTuple(sectionIds),
)

function sectionDocumentSchema<K extends SectionId>(sectionId: K, copy: SectionCopySchemas[K]) {
  return localizedCopySchema(sectionId, copy)
    .extend(documentMetaSchema.shape)
    .strict()
}

type DocumentSchemaTuple<A extends readonly SectionId[]> = A extends readonly [
  infer Head extends SectionId,
  ...infer Tail extends SectionId[],
]
  ? [ReturnType<typeof sectionDocumentSchema<Head>>, ...DocumentSchemaTuple<Tail>]
  : []

function documentSchemaTuple<A extends readonly SectionId[]>(ids: A): DocumentSchemaTuple<A> {
  return ids.map((id) => sectionDocumentSchema(id, sectionCopySchemas[id])) as unknown as DocumentSchemaTuple<A>
}

export const siteSectionSchema = z.discriminatedUnion(
  'sectionId',
  documentSchemaTuple(sectionIds),
)

export type SiteSectionPayload = z.infer<typeof siteSectionPayloadSchema>
export type SiteSectionDocument = z.infer<typeof siteSectionSchema>

export type SiteSections = {
  [K in SectionId]: {
    es: SectionCopy<K>
    en: SectionCopy<K>
  }
}
