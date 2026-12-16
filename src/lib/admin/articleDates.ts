/**
 * Publication is an editorial transition, not the later static deployment.
 * The saved document owns its first publication date; client drafts (including
 * advanced JSON and recovered local drafts) never get to choose or replace it.
 */
export function prepareArticleForSave(
  data: Record<string, unknown>,
  existing: Record<string, unknown> | null,
  now: string,
): Record<string, unknown> {
  const candidate = { ...data }
  const publishedAt = typeof existing?.publishedAt === 'string' ? existing.publishedAt : ''
  const today = now.slice(0, 10)
  const scheduledFor = typeof candidate.scheduledFor === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(candidate.scheduledFor)
    ? candidate.scheduledFor
    : undefined
  if (scheduledFor) candidate.scheduledFor = scheduledFor
  else delete candidate.scheduledFor

  if (publishedAt) candidate.publishedAt = publishedAt
  else if (candidate.status === 'published') candidate.publishedAt = scheduledFor ?? today
  else delete candidate.publishedAt

  candidate.contentUpdatedAt = candidate.publishedAt && candidate.publishedAt > today
    ? candidate.publishedAt
    : today
  return candidate
}

export function restoreArticleSavedDates(
  data: Record<string, unknown>,
  existing: Record<string, unknown> | null,
): Record<string, unknown> {
  const candidate = { ...data }
  if (typeof existing?.publishedAt === 'string') candidate.publishedAt = existing.publishedAt
  else delete candidate.publishedAt
  if (typeof existing?.contentUpdatedAt === 'string') candidate.contentUpdatedAt = existing.contentUpdatedAt
  else delete candidate.contentUpdatedAt
  return candidate
}
