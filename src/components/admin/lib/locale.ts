import { inject, provide, ref, type InjectionKey, type Ref } from 'vue'

export type AdminLocale = 'es' | 'en'

export type AdminLocaleContext = {
  locale: Ref<AdminLocale>
  setLocale: (locale: AdminLocale) => void
}

/** Keeps the chosen language while the user moves between records in this tab. */
export const activeAdminLocale = ref<AdminLocale>('es')

const adminLocaleKey: InjectionKey<AdminLocaleContext> = Symbol('adminLocale')

export function provideAdminLocale(locale: Ref<AdminLocale>): AdminLocaleContext {
  const context: AdminLocaleContext = {
    locale,
    setLocale: (next) => { locale.value = next },
  }
  provide(adminLocaleKey, context)
  return context
}

export function useAdminLocale(): AdminLocaleContext {
  const context = inject(adminLocaleKey, null)
  if (context) return context
  return {
    locale: activeAdminLocale,
    setLocale: (next) => { activeAdminLocale.value = next },
  }
}

export function languageLabel(locale: AdminLocale): string {
  return locale === 'es' ? 'Español' : 'English'
}

/** Find the language segment in a Zod or media error path. */
export function localeFromPath(path: string): AdminLocale | null {
  const segments = path.split('.')
  for (let index = segments.length - 1; index >= 0; index--) {
    const segment = segments[index]
    if (segment === 'es' || segment === 'en') return segment
  }
  return null
}

/** The first language with an error, in path order. */
export function firstLocaleWithIssues(paths: readonly string[]): AdminLocale | null {
  for (const path of paths) {
    const locale = localeFromPath(path)
    if (locale) return locale
  }
  return null
}

export function countLocaleIssues(paths: readonly string[]): Record<AdminLocale, number> {
  const counts: Record<AdminLocale, number> = { es: 0, en: 0 }
  for (const path of paths) {
    const locale = localeFromPath(path)
    if (locale) counts[locale] += 1
  }
  return counts
}
