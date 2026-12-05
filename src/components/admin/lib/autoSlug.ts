import { ref, watch } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import { slugCandidates } from './factories'

/**
 * Keep a new record's slug in step with its editorial title until the author
 * edits the identifier by hand. Existing records are never rewritten.
 */
export function useAutoSlug(collection: CollectionName, draft: Record<string, any>, creating: boolean) {
  const touched = ref(Boolean(draft.id))
  let lastAuto = ''

  watch(() => draft.id, (value) => {
    if (value !== lastAuto) touched.value = true
  }, { flush: 'sync' })

  watch(draft, () => {
    if (!creating || touched.value) return
    const next = slugCandidates(collection, draft)
    if (!next || next === draft.id) return
    lastAuto = next
    draft.id = next
  }, { deep: true })

  return { touched }
}
