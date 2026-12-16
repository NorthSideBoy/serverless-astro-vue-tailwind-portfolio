import type { PublishStatus } from '@/lib/admin/publisherApi'
import type { AdminRecord } from '@/lib/admin/validation'
import { dateValue } from './format'
import { asRecord } from './shared'

/** Last editorial timestamp stored on a record, whether ISO or Firestore Timestamp. */
export function recordUpdatedAt(row: AdminRecord): Date | null {
  const data = asRecord(row.data)
  return dateValue(data.updatedAt) ?? dateValue(data.contentUpdatedAt) ?? null
}

/**
 * Approximate per-record marker: the record was saved after the last build
 * request. The authoritative pending state remains the live fingerprint.
 */
export function isRecordPendingPublish(row: AdminRecord, status: PublishStatus | null): boolean {
  if (!status || status.pendingChanges !== true) return false
  const data = asRecord(row.data)
  if (data.status === 'draft') return false
  const lastBuild = dateValue(status.state.lastBuildAt)
  if (!lastBuild) return false
  const updated = recordUpdatedAt(row)
  return Boolean(updated && updated.getTime() > lastBuild.getTime())
}
