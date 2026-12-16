import { articleBlockSchema, type ArticleBlock, type InlineNode } from '@/data/schemas/article'
import { resolveBlockId } from '@/data/articleUtils'
import { asRecord, asString } from './shared'

export type ArticleHeading = {
  id: string
  text: string
  level: 2 | 3 | 4
  blockIndex: number
}

export type ArticleStats = {
  words: number
  minutes: number
  blocks: number
  headings: ArticleHeading[]
}

function inlineText(nodes: unknown): string {
  if (!Array.isArray(nodes)) return ''
  return (nodes as InlineNode[]).map((node) => {
    if (!node || typeof node !== 'object') return ''
    if (node.type === 'text') return node.text
    if (node.type === 'break') return ' '
    if (node.type === 'link') return inlineText(node.children)
    if (node.type === 'footnoteRef') return ' '
    return ''
  }).join('')
}

function blockText(block: ArticleBlock): string {
  switch (block.type) {
    case 'heading':
    case 'paragraph':
    case 'callout':
      return inlineText(block.segments)
    case 'quote':
      return `${inlineText(block.segments)} ${block.cite?.text ?? ''}`
    case 'list': {
      const walk = (items: typeof block.items): string => items
        .map((item) => `${inlineText(item.segments)} ${item.children ? walk(item.children) : ''}`)
        .join(' ')
      return walk(block.items)
    }
    case 'code':
      return `${block.label} ${block.code}`
    case 'image':
      return `${block.alt} ${block.caption ?? ''}`
    case 'gallery':
      return [block.caption ?? '', ...block.items.map((item) => `${item.alt} ${item.caption ?? ''}`)].join(' ')
    case 'table':
      return [
        block.caption ?? '',
        block.head ? block.head.cells.map((cell) => inlineText(cell.segments)).join(' ') : '',
        ...block.rows.map((row) => row.cells.map((cell) => inlineText(cell.segments)).join(' ')),
      ].join(' ')
    case 'embed':
      return `${block.title} ${block.caption ?? ''}`
    case 'file':
      return `${block.label} ${block.meta ?? ''}`
    case 'footnotes':
      return block.items.map((item) => inlineText(item.segments)).join(' ')
    case 'divider':
      return ''
  }
}

export function computeArticleStats(blocks: readonly Record<string, unknown>[]): ArticleStats {
  const headings: ArticleHeading[] = []
  const parts: string[] = []
  let validCount = 0
  blocks.forEach((raw, index) => {
    const parsed = articleBlockSchema.safeParse(raw)
    if (!parsed.success) return
    validCount += 1
    const block = parsed.data
    parts.push(blockText(block))
    if (block.type === 'heading') {
      headings.push({
        id: resolveBlockId(block, index),
        text: inlineText(block.segments).trim() || `Sección ${index + 1}`,
        level: block.level,
        blockIndex: index,
      })
    }
  })
  const words = parts.join(' ').split(/\s+/).filter(Boolean).length
  return {
    words,
    minutes: Math.max(1, Math.round(words / 200)),
    blocks: validCount,
    headings,
  }
}

export function articlePublicPaths(data: Record<string, unknown>): { locale: 'es' | 'en'; path: string }[] {
  const slug = asString(data.slug).trim() || 'slug'
  const translations = asRecord(data.translations)
  const paths: { locale: 'es' | 'en'; path: string }[] = []
  if (translations.es) paths.push({ locale: 'es', path: `/blog/${slug}/` })
  if (translations.en) paths.push({ locale: 'en', path: `/en/blog/${slug}/` })
  if (!paths.length) paths.push({ locale: 'es', path: `/blog/${slug}/` })
  return paths
}

export function primaryArticlePath(data: Record<string, unknown>): string {
  const paths = articlePublicPaths(data)
  return (paths.find((entry) => entry.locale === 'es') ?? paths[0]!).path
}

export function isFutureSchedule(value: unknown): boolean {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}$/.test(value)
    && value > new Date().toISOString().slice(0, 10)
}
