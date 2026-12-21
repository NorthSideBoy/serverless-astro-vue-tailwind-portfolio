import type { AdminRecord } from '@/lib/admin/validation'
import { recordHeading } from './factories'
import { asRecord, asString } from './shared'

export const DEFAULT_TECHNOLOGY_HOVER = { dark: '#00a8f4', light: '#0068a8' } as const

export function relationOptions(collection: 'experience' | 'projects' | 'stackGroups', records: readonly AdminRecord[]) {
  const rows = records.map((row) => ({
    value: row.id,
    name: recordHeading(collection, asRecord(row.data)),
    data: asRecord(row.data),
  }))
  const nameCounts = new Map<string, number>()
  if (collection === 'stackGroups') {
    for (const row of rows) nameCounts.set(row.name, (nameCounts.get(row.name) ?? 0) + 1)
  }
  return rows.map((row) => {
    const detail = collection === 'experience'
      ? asString(row.data.role)
      : collection === 'projects'
        ? asString(asRecord(row.data.context).es)
        : (nameCounts.get(row.name) ?? 0) > 1 ? row.value.slice(0, 8) : ''
    return {
      value: row.value,
      label: detail ? `${row.name} · ${detail}` : row.name,
    }
  }).sort((a, b) => a.label.localeCompare(b.label, 'es'))
}

export function technologiesInGroup(records: readonly AdminRecord[], groupId: string) {
  if (!groupId) return []
  return records
    .filter((row) => asRecord(row.data).stackGroupId === groupId)
    .map((row) => ({
      id: row.id,
      name: recordHeading('technologies', asRecord(row.data)),
      core: asRecord(row.data).core === true,
      order: Number(asRecord(row.data).order ?? Number.MAX_SAFE_INTEGER),
    }))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, 'es'))
}

export function newTechnologyInGroup(source: Record<string, unknown>, groupId: string) {
  return {
    ...source,
    type: 'technology',
    stackGroupId: groupId,
    hoverColor: { ...DEFAULT_TECHNOLOGY_HOVER },
  }
}
