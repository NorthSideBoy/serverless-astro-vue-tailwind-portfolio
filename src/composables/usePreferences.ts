import { computed, inject, onBeforeUnmount, onMounted, provide, shallowRef, unref, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import { content, type Locale } from '@/data/content'
import { themeStore, type Theme } from '@/stores/theme'

export type { Theme } from '@/stores/theme'

type LocaleInput = Locale | Ref<Locale> | (() => Locale)
type Preferences = {
  theme: Ref<Theme>
  locale: ComputedRef<Locale>
  copy: ComputedRef<typeof content[Locale]>
}
const pagePreferencesKey: InjectionKey<Preferences> = Symbol('pagePreferences')

function useTheme() {
  // Match the dark HTML emitted at build time for the first client render.
  // Once mounted, subscribe to the visitor's stored or system preference.
  const theme = shallowRef<Theme>('dark')
  let unsubscribe: (() => void) | undefined
  onMounted(() => {
    unsubscribe = themeStore.subscribe((value) => { theme.value = value })
  })
  onBeforeUnmount(() => unsubscribe?.())
  return theme
}

function readLocale(input: LocaleInput): Locale {
  return typeof input === 'function' ? input() : unref(input)
}

function createPagePreferences(input: LocaleInput, explicitTheme?: Ref<Theme>): Preferences {
  const locale = computed<Locale>(() => readLocale(input))
  const theme = explicitTheme ?? useTheme()
  return {
    theme,
    locale,
    copy: computed(() => content[locale.value]),
  }
}

/**
 * Provide the page locale (reactive when given a ref/getter) and theme.
 * The CMS preview passes its own controlled theme so switching the preview
 * surface does not mutate the administrator's stored appearance.
 */
export function providePreferences(input: LocaleInput, options: { theme?: Ref<Theme> } = {}) {
  provide(pagePreferencesKey, createPagePreferences(input, options.theme))
}

export function usePreferences(): Preferences {
  const preferences = inject(pagePreferencesKey, null)
  if (!preferences) throw new Error('usePreferences requires a page island context')
  return preferences
}
