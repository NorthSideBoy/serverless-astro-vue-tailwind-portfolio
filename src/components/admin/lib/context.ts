import type { InjectionKey, Ref } from 'vue'

/** Typed injection keys for the admin editor draft context. */
export const sectionSurfaceKey: InjectionKey<Ref<string>> = Symbol('adminSectionSurface')
export const sectionProseKey: InjectionKey<Ref<boolean>> = Symbol('adminSectionProse')
