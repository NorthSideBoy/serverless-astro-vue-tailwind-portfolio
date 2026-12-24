import type { CollectionName } from '@/data/schemas/registry'
import type { AdminCollection, AdminRecord } from '@/lib/admin/validation'
import { asRecord, asString, localized } from './shared'
import { recordHeading } from './factories'

export type UsageLink = {
  module: CollectionName
  id: string
  label: string
  detail: string
}

/**
 * Reverse relations used by the deletion dialog and the “usado en” panel.
 * It reads from the cached graph; the repository still performs the
 * authoritative validation before deleting.
 */
export function usesOf(
  records: Record<AdminCollection, AdminRecord[]>,
  collection: CollectionName,
  id: string,
): UsageLink[] {
  const usages: UsageLink[] = []
  const push = (module: CollectionName, row: AdminRecord, detail: string) => {
    usages.push({ module, id: row.id, label: recordHeading(module, asRecord(row.data)), detail })
  }

  if (collection === 'experience') {
    for (const row of records.projects) {
      const data = asRecord(row.data)
      if (Array.isArray(data.experienceIds) && data.experienceIds.includes(id)) push('projects', row, 'Proyecto')
    }
    for (const row of records.reviews) {
      const data = asRecord(row.data)
      if (Array.isArray(data.experienceIds) && data.experienceIds.includes(id)) push('reviews', row, 'Reseña')
    }
  }
  if (collection === 'projects') {
    for (const row of records.reviews) {
      const data = asRecord(row.data)
      if (Array.isArray(data.projectIds) && data.projectIds.includes(id)) push('reviews', row, 'Reseña')
    }
  }
  if (collection === 'technologies') {
    for (const row of records.projects) {
      const data = asRecord(row.data)
      if (Array.isArray(data.tech) && data.tech.some((item) => asString(asRecord(item).id) === id)) push('projects', row, 'Proyecto')
    }
    for (const row of records.experience) {
      const data = asRecord(row.data)
      if (Array.isArray(data.tech) && data.tech.some((item) => asString(asRecord(item).id) === id)) push('experience', row, 'Experiencia')
    }
    for (const row of records.siteSections) {
      const data = asRecord(row.data)
      const sectionId = asString(data.sectionId) || asString(data.slug)
      if (sectionId !== 'ai') continue
      const copy = asRecord(data.copy)
      const used = (['es', 'en'] as const).some((lang) => {
        const method = asRecord(copy[lang]).method
        return Array.isArray(method) && method.some((item) => {
          const refs = asRecord(item).tech
          return Array.isArray(refs) && refs.some((reference) => asString(asRecord(reference).id) === id)
        })
      })
      if (used) push('siteSections', row, 'Sección')
    }
  }
  if (collection === 'stackGroups') {
    for (const row of records.technologies) {
      const data = asRecord(row.data)
      if (data.stackGroupId === id) push('technologies', row, 'Tecnología')
    }
  }
  if (collection === 'education' || collection === 'certifications' || collection === 'siteSections') {
    return []
  }
  return usages
}

export function technologyName(
  records: Record<AdminCollection, AdminRecord[]>,
  id: string,
): string {
  const row = records.technologies.find((entry) => entry.id === id)
  return row ? asString(asRecord(row.data).name) || id : id
}

export function stackGroupName(
  records: Record<AdminCollection, AdminRecord[]>,
  id: string,
): string {
  const row = records.stackGroups.find((entry) => entry.id === id)
  if (!row) return id
  const name = localized(asRecord(row.data).name)
  return name.es || name.en || id
}
