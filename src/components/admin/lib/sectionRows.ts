import { practiceIcons } from '@/data/schemas/siteSection'
import { selectedIndex } from '@/data/sections/presentation'
import type { SectionItemField } from '@/data/sections/definitions'

export type SectionRow = Record<string, any>

export function newSectionRow(fields: SectionItemField[]): SectionRow {
  return Object.fromEntries(fields.map(field => [
    field.key, field.type === 'rich-text' || field.type === 'string-list' ? [] : '',
  ]))
}

export function rowTitle(item: SectionRow) {
  return [item.title, item.label, item.value].filter(Boolean).join(' · ')
}

// Materialize positional defaults before an edit would change their meaning.
export function preserveSelection(key: string, rows: SectionRow[]) {
  if (key === 'practices') rows.forEach((row, index) => { row.icon ??= practiceIcons[index] })
  if (key === 'areas' || key === 'stats') {
    const selected = selectedIndex(rows, key === 'areas' ? 2 : 1)
    rows.forEach((row, index) => { row.selected = index === selected })
  }
}
