import { z } from 'zod'
import { calloutTones } from './article/catalog'
import {
  inlineBreakNodeSchema,
  inlineLinkSchema,
  inlineTextNodeSchema,
  linkHrefSchema,
} from './article/inline'

export const sectionInlineNodeSchema = z.discriminatedUnion('type', [
  inlineTextNodeSchema,
  inlineBreakNodeSchema,
  inlineLinkSchema,
])

export type SectionInlineNode = z.infer<typeof sectionInlineNodeSchema>

function hasText(nodes: SectionInlineNode[]) {
  return nodes.some(node => node.type === 'text'
    ? node.text.trim() : node.type === 'link' && node.children.some(child => child.type === 'text' && child.text.trim()))
}
const segments = (limit: number) => z.array(sectionInlineNodeSchema).min(1).max(limit).refine(hasText, 'Escribe el texto del bloque.')

export interface SectionListItem {
  segments: SectionInlineNode[]
  children?: SectionListItem[]
}

const sectionListItemSchema: z.ZodType<SectionListItem> = z.lazy(() =>
  z
    .object({
      segments: segments(100),
      children: z.array(sectionListItemSchema).min(1).max(20).optional(),
    })
    .strict(),
)

const paragraphBlockSchema = z
  .object({
    type: z.literal('paragraph'),
    segments: segments(200),
  })
  .strict()

const listBlockSchema = z
  .object({
    type: z.literal('list'),
    ordered: z.boolean().optional(),
    start: z.number().int().positive().max(1000).optional(),
    items: z.array(sectionListItemSchema).min(1).max(100),
  })
  .strict()

const quoteBlockSchema = z
  .object({
    type: z.literal('quote'),
    segments: segments(200),
    cite: z
      .object({
        text: z.string().min(1).max(300),
        href: linkHrefSchema.optional(),
      })
      .strict()
      .optional(),
  })
  .strict()

const calloutBlockSchema = z
  .object({
    type: z.literal('callout'),
    tone: z.enum(calloutTones).optional(),
    title: z.string().min(1).max(160).optional(),
    segments: segments(200),
  })
  .strict()

const dividerBlockSchema = z.object({ type: z.literal('divider') }).strict()

export const sectionProseBlockSchema = z.discriminatedUnion('type', [
  paragraphBlockSchema,
  listBlockSchema,
  quoteBlockSchema,
  calloutBlockSchema,
  dividerBlockSchema,
])

export type SectionProseBlock = z.infer<typeof sectionProseBlockSchema>

export const sectionRichTextSchema = z.array(sectionInlineNodeSchema).min(1).max(200)

export function inlineTextLength(nodes: readonly SectionInlineNode[]): number {
  let length = 0
  for (const node of nodes) {
    if (node.type === 'text') length += node.text.length
    else if (node.type === 'break') length += 1
    else if (node.type === 'link') length += inlineTextLength(node.children)
  }
  return length
}

export function richTextSchema(max: number, optional = false) {
  return z.array(sectionInlineNodeSchema).max(200).refine(
    nodes => (optional && !nodes.length) || hasText(nodes),
    'Escribe el texto del campo.',
  ).refine(
    (nodes) => inlineTextLength(nodes) <= max,
    `El texto supera el máximo de ${max} caracteres.`,
  )
}

export function plainToInline(text: string): SectionInlineNode[] {
  const parts = text.split('\n')
  const nodes: SectionInlineNode[] = []
  parts.forEach((part, index) => {
    if (index > 0) nodes.push({ type: 'break' })
    nodes.push({ type: 'text', text: part })
  })
  return nodes.length ? nodes : [{ type: 'text', text: ' ' }]
}

export function paragraphsToBlocks(paragraphs: readonly string[]): SectionProseBlock[] {
  return paragraphs.map((paragraph) => ({
    type: 'paragraph' as const,
    segments: plainToInline(paragraph),
  }))
}

export function isRichText(value: unknown): value is SectionInlineNode[] {
  return Array.isArray(value) && value.every(
    (node) => Boolean(node) && typeof node === 'object' && 'type' in node,
  )
}

export function isProseBlocks(value: unknown): value is SectionProseBlock[] {
  return Array.isArray(value) && value.every(
    (block) => Boolean(block) && typeof block === 'object' && 'type' in block,
  )
}
