import { z } from 'zod'
import {
  documentMetaSchema,
  httpsUrlSchema,
  localizedSchema,
  orderSchema,
  imageAssetSchema,
  imageFocusSchema,
  imageZoomSchema,
  uuidSchema,
  yearMonthSchema,
} from './primitives'
import { technologyReferenceSchema, type TechnologyReference } from './technology'
import { imageFitValues } from '../imageFit'

export const projectVisibilitySchema = z.enum(['public', 'private'])

export const projectMediaSchema = z.discriminatedUnion('type', [
  z
    .object({
      type: z.literal('cover'),
      dark: imageAssetSchema,
      light: imageAssetSchema,
      alt: localizedSchema,
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      fit: z.enum(imageFitValues).optional(),
      focus: imageFocusSchema.optional(),
      zoom: imageZoomSchema.optional(),
      darkFocus: imageFocusSchema.optional(),
      darkZoom: imageZoomSchema.optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('logo'),
      src: imageAssetSchema,
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      fit: z.enum(imageFitValues).optional(),
      focus: imageFocusSchema.optional(),
      zoom: imageZoomSchema.optional(),
    })
    .strict(),
  z
    .object({
      type: z.literal('monogram'),
      label: z.string().min(1),
    })
    .strict(),
])

export type ProjectMedia = z.infer<typeof projectMediaSchema>

export const projectLinkSchema = z
  .object({
    href: httpsUrlSchema,
    label: localizedSchema,
  })
  .strict()

export const projectRepositorySchema = z
  .object({
    name: z.string().trim().min(1).max(200),
    href: httpsUrlSchema,
  })
  .strict()

export type ProjectLink = z.infer<typeof projectLinkSchema>
export type ProjectRepository = z.infer<typeof projectRepositorySchema>
export type ProjectVisibility = z.infer<typeof projectVisibilitySchema>

function normalizedUrl(value: string) {
  return value.trim().replace(/\/+$/, '').toLowerCase()
}

export const projectSchema = documentMetaSchema
  .extend({
    order: orderSchema,
    title: localizedSchema,
    summary: localizedSchema,
    description: localizedSchema.optional(),
    collaboration: z.boolean(),
    featured: z.boolean(),
    visibility: projectVisibilitySchema,
    context: localizedSchema,
    experienceIds: z.array(uuidSchema).max(50),
    role: localizedSchema.optional(),
    startMonth: yearMonthSchema.optional(),
    endMonth: yearMonthSchema.nullable().optional(),
    platforms: z.array(z.string().min(1)).max(20).optional(),
    tech: z.array(technologyReferenceSchema).min(1).max(50),
    media: projectMediaSchema,
    links: z.array(projectLinkSchema).max(20),
    code: z.string().min(1).optional(),
    repos: z.array(projectRepositorySchema).max(50).optional(),
    meta: z.string().min(1).optional(),
  })
  .strict()
  .superRefine((project, context) => {
    if (new Set(project.tech.map((technology) => technology.id)).size !== project.tech.length) {
      context.addIssue({
        code: 'custom',
        path: ['tech'],
        message: 'Technology references cannot contain duplicates',
      })
    }
    if (project.startMonth === undefined && project.endMonth !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['startMonth'],
        message: 'startMonth must be present when endMonth is set',
      })
    }
    if (project.startMonth && project.endMonth && project.endMonth < project.startMonth) {
      context.addIssue({
        code: 'custom',
        path: ['endMonth'],
        message: 'endMonth must be greater than or equal to startMonth',
      })
    }
    if (project.visibility === 'private' && project.repos !== undefined) {
      context.addIssue({
        code: 'custom',
        path: ['repos'],
        message: 'Private projects cannot have repositories',
      })
    }
    if (project.repos) {
      const seen = new Set<string>()
      project.repos.forEach((repo, index) => {
        const key = normalizedUrl(repo.href)
        if (seen.has(key)) {
          context.addIssue({
            code: 'custom',
            path: ['repos', index, 'href'],
            message: 'Repository URLs cannot contain duplicates',
          })
        }
        seen.add(key)
      })
      const repositories = new Set(project.repos.map((repo) => normalizedUrl(repo.href)))
      project.links.forEach((link, index) => {
        if (repositories.has(normalizedUrl(link.href))) {
          context.addIssue({
            code: 'custom',
            path: ['links', index, 'href'],
            message: 'Project links cannot duplicate repository URLs',
          })
        }
      })
    }
  })

export type ProjectDocument = z.infer<typeof projectSchema>
export type Project = Omit<ProjectDocument, 'tech'> & {
  tech: TechnologyReference[]
  period?: { es: string; en: string }
}
