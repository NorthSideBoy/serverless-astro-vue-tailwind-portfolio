import type { CollectionName } from './registry'

/**
 * Read-only bridge for v2 documents written before editorial slugs were removed.
 * Keep the persisted schemas strict; new writes use only the current shape.
 * Remove this bridge once the one-time Firestore migration has been verified.
 */
export function normalizeLegacyEditorialDocument(
  collection: CollectionName,
  source: Record<string, unknown>,
): Record<string, unknown> {
  if (collection === 'articles' || collection === 'reviews' || !('slug' in source)) {
    return source
  }
  const { slug, ...data } = source
  if (collection !== 'siteSections') return data
  if (data.sectionId !== undefined && data.sectionId !== slug) {
    throw new Error(`siteSections/${String(source.id)}: conflicting sectionId and legacy slug`)
  }
  return { ...data, sectionId: data.sectionId ?? slug }
}
