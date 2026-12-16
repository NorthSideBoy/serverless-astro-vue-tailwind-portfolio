import type { AdminCollection, AdminRecord } from '@/lib/admin/validation'
import type { CollectionName } from '@/data/schemas/registry'
import { referencedMediaPaths } from '@/lib/admin/media'
import { recordHeading } from './factories'
import { collectionConfigs } from './collections'
import { asRecord } from './shared'

export type MediaUsage = {
  module: CollectionName
  id: string
  label: string
  detail: string
}

/** Reverse index of every editorial record that references a stored media path. */
export function buildMediaUsage(records: Record<AdminCollection, AdminRecord[]>): Map<string, MediaUsage[]> {
  const index = new Map<string, MediaUsage[]>()
  const collections: CollectionName[] = [
    'siteSettings', 'siteSections', 'stackGroups', 'technologies', 'experience',
    'projects', 'education', 'certifications', 'articles', 'reviews',
  ]
  for (const module of collections) {
    for (const row of records[module]) {
      const data = asRecord(row.data)
      const paths = referencedMediaPaths(data)
      if (!paths.length) continue
      const usage: MediaUsage = {
        module,
        id: row.id,
        label: recordHeading(module, data),
        detail: collectionConfigs[module].singular,
      }
      for (const path of paths) {
        index.set(path, [...(index.get(path) ?? []), usage])
      }
    }
  }
  return index
}
