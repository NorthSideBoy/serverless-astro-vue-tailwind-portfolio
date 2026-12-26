import { onBeforeUnmount, watch, type Ref } from 'vue'
import { normalizeRoles, type ReviewDraft } from '@/data/reviews'

const DRAFT_KEY = 'sl-review-draft'

type StoredDraft = {
  version: 1
  uid: string
  savedAt: number
  draft: ReviewDraft
}

function cloneDraft(source: ReviewDraft): ReviewDraft {
  return {
    ...source,
    roles: [...source.roles],
    experienceIds: [...source.experienceIds],
    projectIds: [...source.projectIds],
  }
}

/**
 * Owner-scoped review draft persistence in sessionStorage (R-STATE-05/06).
 * Every storage access is guarded and writes are debounced while editing.
 */
export function useReviewDraftStorage(options: {
  draft: Ref<ReviewDraft>
  user: Ref<{ uid: string } | null | undefined>
  phase: Ref<string>
}) {
  let draftTimer: number | undefined
  let writesSuppressed = false

  function read(uid: string): ReviewDraft | null {
    try {
      const raw = sessionStorage.getItem(DRAFT_KEY)
      if (!raw) return null

      const stored = JSON.parse(raw) as Partial<StoredDraft>
      if (stored.version !== 1 || stored.uid !== uid || !stored.draft) return null
      const candidate = stored.draft
      if (
        typeof candidate.anchorId !== 'string'
        || !Array.isArray(candidate.roles)
        || !Array.isArray(candidate.experienceIds)
        || !Array.isArray(candidate.projectIds)
        || typeof candidate.quote !== 'string'
      ) {
        return null
      }

      const rating = typeof candidate.rating === 'number'
        && Number.isInteger(candidate.rating)
        && candidate.rating >= 1
        && candidate.rating <= 5
        ? candidate.rating
        : null

      return {
        anchorId: candidate.anchorId,
        roles: normalizeRoles(candidate.roles.filter((role): role is string => typeof role === 'string')),
        experienceIds: candidate.experienceIds.filter(
          (id): id is string => typeof id === 'string',
        ),
        projectIds: candidate.projectIds.filter(
          (id): id is string => typeof id === 'string',
        ),
        rating,
        quote: candidate.quote,
        locale: candidate.locale === 'en' ? 'en' : 'es',
      }
    } catch {
      return null
    }
  }

  function write(uid: string): void {
    try {
      const payload: StoredDraft = {
        version: 1,
        uid,
        savedAt: Date.now(),
        draft: cloneDraft(options.draft.value),
      }
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(payload))
    } catch {
      // Storage may be disabled or full; the form keeps working in memory.
    }
  }

  function clear(): void {
    try {
      sessionStorage.removeItem(DRAFT_KEY)
    } catch {
      // Ignore disabled storage.
    }
  }

  function schedule(): void {
    if (writesSuppressed) return
    const currentUser = options.user.value
    if (!currentUser) return
    if (options.phase.value !== 'new' && options.phase.value !== 'pending') return

    if (draftTimer) window.clearTimeout(draftTimer)
    draftTimer = window.setTimeout(() => write(currentUser.uid), 450)
  }

  function suppress(value: boolean): void {
    writesSuppressed = value
  }

  watch(options.draft, schedule, { deep: true })

  onBeforeUnmount(() => {
    if (draftTimer) window.clearTimeout(draftTimer)
  })

  return { read, clear, schedule, suppress }
}
