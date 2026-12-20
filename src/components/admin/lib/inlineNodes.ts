export type InlineNodeLike = {
  type: string
  text?: string
  marks?: string[]
  href?: string
  id?: string
  children?: InlineNodeLike[]
  [key: string]: unknown
}

const markOrder = ['strong', 'em', 'underline', 'strike', 'code']

function sortedMarks(marks: readonly string[] | undefined): string[] {
  return [...(marks ?? [])].sort((left, right) => {
    const leftIndex = markOrder.indexOf(left)
    const rightIndex = markOrder.indexOf(right)
    if (leftIndex === -1 && rightIndex === -1) return left.localeCompare(right)
    if (leftIndex === -1) return 1
    if (rightIndex === -1) return -1
    return leftIndex - rightIndex
  })
}

function sameMarks(left: readonly string[] | undefined, right: readonly string[] | undefined): boolean {
  const leftValue = left ?? []
  const rightValue = right ?? []
  return leftValue.length === rightValue.length && leftValue.every((mark, index) => mark === rightValue[index])
}

function canonicalRun(nodes: readonly InlineNodeLike[], allowFootnote: boolean): InlineNodeLike[] {
  const result: InlineNodeLike[] = []
  for (const node of nodes) {
    if (!node || typeof node !== 'object') continue
    if (node.type === 'text') {
      const text = typeof node.text === 'string' ? node.text : ''
      if (!text) continue
      const marks = sortedMarks(node.marks)
      const normalized: InlineNodeLike = {
        type: 'text',
        text,
        ...(marks.length ? { marks } : {}),
      }
      const previous = result.at(-1)
      if (previous?.type === 'text' && sameMarks(previous.marks, normalized.marks)) {
        previous.text = `${previous.text ?? ''}${text}`
      } else {
        result.push(normalized)
      }
      continue
    }
    if (node.type === 'break') {
      result.push({ type: 'break' })
      continue
    }
    if (node.type === 'link') {
      const children = canonicalRun(Array.isArray(node.children) ? node.children : [], false)
      if (!children.length) continue
      result.push({ type: 'link', href: String(node.href ?? ''), children })
      continue
    }
    if (node.type === 'footnoteRef' && allowFootnote) {
      result.push({ type: 'footnoteRef', id: String(node.id ?? '') })
    }
  }
  return result
}

/**
 * Compare rich-text values semantically. Empty text placeholders, mark order
 * and adjacent text runs are editor details, not editorial changes.
 */
export function canonicalInlineNodes(nodes: unknown): InlineNodeLike[] {
  if (!Array.isArray(nodes)) return []
  return canonicalRun(nodes as InlineNodeLike[], true)
}

export function sameInlineNodes(left: unknown, right: unknown): boolean {
  return JSON.stringify(canonicalInlineNodes(left)) === JSON.stringify(canonicalInlineNodes(right))
}
