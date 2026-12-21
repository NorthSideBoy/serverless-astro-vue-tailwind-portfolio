import { inject, provide, type InjectionKey } from 'vue'

/**
 * Shared editorial draft model. Editors mutate this injected model instead of
 * mutating a prop object; the shell is its single owner.
 */
const adminDraftKey: InjectionKey<Record<string, unknown>> = Symbol('adminDraft')

export function provideAdminDraft<T extends Record<string, unknown>>(draft: T): T {
  provide(adminDraftKey, draft)
  return draft
}

export function useAdminDraft<T extends Record<string, any> = Record<string, any>>(): T {
  const draft = inject(adminDraftKey, null)
  if (!draft) throw new Error('useAdminDraft requires the admin editor shell')
  return draft as T
}
