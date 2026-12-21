import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch, type Ref } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import { clearDraft, readDraft, writeDraft, type StoredDraft } from '@/components/admin/lib/draftStorage'
import { normalizeDraft } from '@/components/admin/lib/factories'
import { dateValue } from '@/components/admin/lib/format'
import { clonePlain, stableStringify } from '@/components/admin/lib/shared'

/**
 * Local editorial draft recovery (R-STATE-07). Persists only the current
 * collection document, validates it on read, and offers restoration when a
 * stored draft differs from the saved baseline.
 */
export function useAdminDraftRecovery(options: {
  collection: () => CollectionName
  draftKey: () => string
  draft: object
  dirty: Ref<boolean>
  baseline: Ref<string>
  recordData: () => Record<string, unknown> | undefined
  snapshot: () => Record<string, unknown>
  restoreDraft: (data: Record<string, unknown>) => void
  shouldPersistOnUnmount: () => boolean
  notify: (message: string, tone?: 'success' | 'error' | 'info') => void
}) {
  const restorable = shallowRef<StoredDraft | null>(null)
  const draftWarning = ref(false)
  const localSavedAt = ref<number | null>(null)
  let draftTimer: number | undefined

  const serverUpdatedAt = computed(() => {
    const data = options.recordData()
    if (!data) return ''
    const updated = dateValue(data.updatedAt) ?? dateValue(data.contentUpdatedAt)
    return updated ? updated.toISOString() : ''
  })

  const restoreBaseMismatch = computed(() => {
    const baseRaw = restorable.value?.baseUpdatedAt ?? ''
    const serverRaw = serverUpdatedAt.value
    if (!baseRaw || !serverRaw) return false
    // Older drafts stored the article's date-only contentUpdatedAt.
    if (/^\d{4}-\d{2}-\d{2}$/.test(baseRaw)) return baseRaw !== serverRaw.slice(0, 10)
    const base = dateValue(baseRaw)
    const server = dateValue(serverRaw)
    return Boolean(base && server && base.getTime() !== server.getTime())
  })

  function persistLocalDraft() {
    if (!options.dirty.value) return
    const ok = writeDraft(
      options.collection(),
      options.draftKey(),
      options.snapshot(),
      serverUpdatedAt.value || undefined,
    )
    draftWarning.value = !ok
    if (ok) localSavedAt.value = Date.now()
  }

  function warnBeforeUnload(event: BeforeUnloadEvent) {
    if (!options.dirty.value) return
    persistLocalDraft()
    event.preventDefault()
  }

  function onVisibilityChange() {
    if (document.visibilityState === 'hidden' && options.dirty.value) persistLocalDraft()
  }

  function restoreLocalDraft() {
    if (!restorable.value) return
    const savedAt = restorable.value.savedAt
    options.restoreDraft(restorable.value.data)
    localSavedAt.value = savedAt || Date.now()
    restorable.value = null
    options.notify('Borrador local restaurado.', 'info')
  }

  function discardLocalDraft() {
    clearDraft(options.collection(), options.draftKey())
    restorable.value = null
    draftWarning.value = false
  }

  function clearRecoveredState() {
    window.clearTimeout(draftTimer)
    restorable.value = null
    draftWarning.value = false
    localSavedAt.value = null
  }

  function markSaved() {
    window.clearTimeout(draftTimer)
    clearDraft(options.collection(), options.draftKey())
    draftWarning.value = false
    localSavedAt.value = null
  }

  watch(options.draft, () => {
    window.clearTimeout(draftTimer)
    if (!options.dirty.value) {
      clearDraft(options.collection(), options.draftKey())
      draftWarning.value = false
      localSavedAt.value = null
      return
    }
    draftTimer = window.setTimeout(persistLocalDraft, 450)
  }, { deep: true })

  onMounted(() => {
    const stored = readDraft(options.collection(), options.draftKey())
    if (stored) {
      try {
        const normalized = normalizeDraft(options.collection(), clonePlain(stored.data))
        if (stableStringify(normalized) !== options.baseline.value) restorable.value = stored
        else clearDraft(options.collection(), options.draftKey())
      } catch {
        clearDraft(options.collection(), options.draftKey())
      }
    }
    window.addEventListener('beforeunload', warnBeforeUnload)
    document.addEventListener('visibilitychange', onVisibilityChange)
  })

  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', warnBeforeUnload)
    document.removeEventListener('visibilitychange', onVisibilityChange)
    window.clearTimeout(draftTimer)
    if (options.dirty.value && options.shouldPersistOnUnmount()) {
      writeDraft(
        options.collection(),
        options.draftKey(),
        options.snapshot(),
        serverUpdatedAt.value || undefined,
      )
    }
  })

  return {
    restorable,
    draftWarning,
    localSavedAt,
    serverUpdatedAt,
    restoreBaseMismatch,
    persistLocalDraft,
    restoreLocalDraft,
    discardLocalDraft,
    clearRecoveredState,
    markSaved,
  }
}
