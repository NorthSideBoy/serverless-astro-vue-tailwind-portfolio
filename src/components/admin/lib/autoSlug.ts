import { ref, watch } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import { slugCandidates } from './factories'

/**
 * Keep a new record's slug in step with its editorial title until the author
 * edits the identifier by hand. Existing records are never rewritten.
 */
export function useAutoSlug(collection: CollectionName, draft: Record<string, any>, creating: boolean) {
  const touched = ref(Boolean(draft.slug))
  let lastAuto = ''

  watch(() => draft.slug, (value) => {
    if (value !== lastAuto) touched.value = true
  }, { flush: 'sync' })

  watch(draft, () => {
    if (!creating || touched.value) return
    const next = slugCandidates(collection, draft)
    if (!next || next === draft.slug) return
    lastAuto = next
    draft.slug = next
  }, { deep: true })

  return { touched }
}
