import { computed, ref, watch } from 'vue'
import {
  CONTACT_FIELDS,
  CONTACT_LIMITS,
  createEmptyContactDraft,
  validateContactDraft,
  type ContactDraft,
  type ContactField,
  type ContactFormErrors,
} from '@/data/contact'
import type { Locale } from '@/data/schemas/primitives'

const STORAGE_PREFIX = 'sl-contact-draft'

function storageKey(locale: Locale): string {
  return `${STORAGE_PREFIX}:${locale}`
}

/** Restore a partial draft; lengths are clamped so a stale entry can never break the form. */
function readDraft(locale: Locale): ContactDraft {
  const empty = createEmptyContactDraft(locale)
  if (typeof window === 'undefined') return empty
  try {
    const raw = window.sessionStorage.getItem(storageKey(locale))
    if (!raw) return empty
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return empty
    const record = parsed as Partial<Record<ContactField, unknown>>
    const subject = typeof record.subject === 'string'
      ? record.subject.slice(0, CONTACT_LIMITS.subjectMax)
      : ''
    const message = typeof record.message === 'string'
      ? record.message.slice(0, CONTACT_LIMITS.messageMax)
      : ''
    return { subject, message, locale }
  } catch {
    return empty
  }
}

export function useContactForm(options: { locale: Locale }) {
  const draft = ref<ContactDraft>(readDraft(options.locale))
  const showErrors = ref(false)
  const touched = ref<Partial<Record<ContactField, boolean>>>({})

  const errors = computed<ContactFormErrors>(() => validateContactDraft(draft.value))
  const isValid = computed(() => Object.keys(errors.value).length === 0)
  const messageLength = computed(() => Array.from(draft.value.message).length)

  function revealErrors(): ContactFormErrors {
    showErrors.value = true
    return errors.value
  }

  function blurField(field: ContactField): void {
    touched.value = { ...touched.value, [field]: true }
  }

  function showsError(field: ContactField): boolean {
    return showErrors.value || Boolean(touched.value[field])
  }

  function clearStorage(): void {
    if (typeof window === 'undefined') return
    try {
      window.sessionStorage.removeItem(storageKey(options.locale))
    } catch {
      /* Storage is optional; the in-memory draft still works. */
    }
  }

  function reset(): void {
    draft.value = createEmptyContactDraft(options.locale)
    showErrors.value = false
    touched.value = {}
    clearStorage()
  }

  if (typeof window !== 'undefined') {
    watch(
      draft,
      (value) => {
        try {
          if (!value.subject && !value.message) {
            window.sessionStorage.removeItem(storageKey(options.locale))
            return
          }
          window.sessionStorage.setItem(storageKey(options.locale), JSON.stringify({
            subject: value.subject,
            message: value.message,
          }))
        } catch {
          /* Storage can be unavailable or full; the form keeps working in memory. */
        }
      },
      { deep: true },
    )
  }

  return {
    draft,
    errors,
    isValid,
    showErrors,
    touched,
    messageLength,
    revealErrors,
    blurField,
    showsError,
    reset,
    fields: CONTACT_FIELDS,
  }
}
