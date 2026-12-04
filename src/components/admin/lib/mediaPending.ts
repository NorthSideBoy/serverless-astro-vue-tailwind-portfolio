import { computed, inject, provide, shallowRef, type ComputedRef, type InjectionKey } from 'vue'

type MediaPending = {
  count: Readonly<ComputedRef<number>>
  set: (field: symbol, pending: boolean) => void
}

const key: InjectionKey<MediaPending> = Symbol('admin-media-pending')

export function provideMediaPending(): void {
  const fields = new Set<symbol>()
  const size = shallowRef(0)
  provide(key, {
    count: computed(() => size.value),
    set(field, pending) {
      if (pending) fields.add(field)
      else fields.delete(field)
      size.value = fields.size
    },
  })
}

export function useMediaPending(): MediaPending {
  const state = inject(key)
  if (!state) throw new Error('Los controles del almacenamiento requieren el contexto del CMS.')
  return state
}
