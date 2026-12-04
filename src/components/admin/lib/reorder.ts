/**
 * Move one item inside a list without mutating the source. The admin lists use
 * this for pointer and keyboard reordering; the saved order is always the
 * resulting array.
 */
export function moveItem<T>(items: readonly T[], from: number, to: number): T[] {
  if (from === to) return [...items]
  if (from < 0 || to < 0 || from >= items.length || to >= items.length) return [...items]
  const next = [...items]
  const [item] = next.splice(from, 1)
  next.splice(to, 0, item!)
  return next
}
