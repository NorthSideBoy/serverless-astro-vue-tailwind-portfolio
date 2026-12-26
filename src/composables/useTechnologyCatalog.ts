import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'
import type { StackTechnology } from '@/data/schemas/technology'

export type ReferenceTechnology = Pick<StackTechnology,
  'id' | 'name' | 'icon' | 'resolvedIconPath' | 'customIcon' | 'href' | 'hoverColor'>

// Share the resolved marks within one Vue root, without serializing an SVG path per use.
const catalogKey: InjectionKey<ComputedRef<Map<string, ReferenceTechnology>>> = Symbol('technologies')

export function provideTechnologyCatalog(source: () => readonly ReferenceTechnology[]) {
  provide(catalogKey, computed(() => new Map(source().map(item => [item.id, item]))))
}

export function useTechnologyCatalog() {
  return inject(catalogKey, null)
}
