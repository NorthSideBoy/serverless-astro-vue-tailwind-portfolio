import { z } from 'zod'
import { localizedSchema } from './primitives'

/**
 * The single public byline for the blog. It lives inside the fixed Blog site
 * section instead of its own collection because the portfolio has one author.
 */
export const authorSchema = z
  .object({
    name: z.string().min(1).max(80),
    initials: z.string().min(1).max(4),
    note: localizedSchema,
  })
  .strict()

export type Author = z.infer<typeof authorSchema>
