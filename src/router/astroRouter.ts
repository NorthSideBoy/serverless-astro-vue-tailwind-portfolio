import {
  computed,
  defineComponent,
  h,
  inject,
  onBeforeUnmount,
  provide,
  reactive,
  toValue,
  watchEffect,
  type InjectionKey,
  type MaybeRefOrGetter,
} from 'vue'
import type { Locale } from '@/data/content'
import {
  alternateLocalePath,
  blogPath,
  homePath,
  projectsPath,
  reviewAccessPath,
  reviewPanelPath,
  reviewsPath,
  routePath,
  type PublicRouteName,
} from '@/data/paths'

type Page = 'home' | 'projects' | 'blog' | 'article' | 'reviews' | 'review-access' | 'review-panel' | 'not-found' | 'admin'
type Destination = string | {
  path?: string
  name?: Page
  slug?: string
  hash?: string
  query?: Record<string, string>
}
type Route = { name: Page; path: string; hash: string; fullPath: string; query: Record<string, string>; locale: Locale }

const routeKey: InjectionKey<Route> = Symbol('astroRoute')

function defaultPagePath(page: Page, locale: Locale): string {
  switch (page) {
    case 'home': return homePath(locale)
    case 'projects': return projectsPath(locale)
    case 'blog': return blogPath(locale)
    case 'reviews': return reviewsPath(locale)
    case 'review-access': return reviewAccessPath(locale)
    case 'review-panel': return reviewPanelPath(locale)
    default: return '/'
  }
}

function splitSuffix(value: string): [string, string] {
  const index = value.search(/[?#]/)
  return index < 0 ? [value, ''] : [value.slice(0, index), value.slice(index)]
}

function buildSuffix(
  embedded: string,
  extraQuery?: Record<string, string>,
  extraHash?: string,
): string {
  const hashIndex = embedded.indexOf('#')
  const beforeHash = hashIndex >= 0 ? embedded.slice(0, hashIndex) : embedded
  const embeddedHash = hashIndex >= 0 ? embedded.slice(hashIndex) : ''
  const queryIndex = beforeHash.indexOf('?')
  const params = new URLSearchParams(queryIndex >= 0 ? beforeHash.slice(queryIndex + 1) : '')
  if (extraQuery) {
    for (const [key, value] of Object.entries(extraQuery)) params.set(key, value)
  }
  const query = params.toString()
  const rawHash = extraHash ?? embeddedHash
  const hash = rawHash ? (rawHash.startsWith('#') ? rawHash : `#${rawHash}`) : ''
  return `${query ? `?${query}` : ''}${hash}`
}

function namedPath(name: Page, locale: Locale, slug?: string): string | undefined {
  if (name === 'not-found' || name === 'admin') return undefined
  return routePath({ name: name as PublicRouteName, slug }, locale) ?? undefined
}

export function provideRoute(
  page: MaybeRefOrGetter<Page>,
  locale: MaybeRefOrGetter<Locale>,
  pagePath?: MaybeRefOrGetter<string | undefined>,
) {
  const initialPage = toValue(page)
  const initialLocale = toValue(locale)
  const explicitPath = toValue(pagePath)
  const path = explicitPath ?? (
    typeof window === 'undefined'
      ? defaultPagePath(initialPage, initialLocale)
      : window.location.pathname
  )
  const hash = typeof window === 'undefined' ? '' : window.location.hash
  const query = typeof window === 'undefined'
    ? {}
    : Object.fromEntries(new URLSearchParams(window.location.search))
  const route = reactive<Route>({
    name: initialPage,
    path,
    hash,
    fullPath: path + hash,
    query,
    locale: initialLocale,
  })
  provide(routeKey, route)

  // The isolated preview can change document or locale without remounting
  // the surface; keep the injected route in sync with its reactive inputs.
  watchEffect(() => {
    route.name = toValue(page)
    route.locale = toValue(locale)
    const nextPath = toValue(pagePath)
    if (nextPath) {
      route.path = nextPath
      route.fullPath = nextPath + route.hash
    }
  })

  if (typeof window === 'undefined') return

  // Native anchor navigation updates the URL fragment without going through
  // this router. Keep the reactive route in sync so hash-driven UI (reviews,
  // deep links) sees the fragment the visitor just followed.
  const syncFromLocation = () => {
    route.path = window.location.pathname
    route.hash = window.location.hash
    route.query = Object.fromEntries(new URLSearchParams(window.location.search))
    route.fullPath = route.path + route.hash
  }

  window.addEventListener('hashchange', syncFromLocation)
  onBeforeUnmount(() => window.removeEventListener('hashchange', syncFromLocation))
}

export function useRoute(): Route {
  return inject(routeKey, reactive({
    name: 'home' as Page,
    path: '/',
    hash: '',
    fullPath: '/',
    query: {},
    locale: 'es' as Locale,
  }))
}

export function toHref(to: Destination, locale: Locale, currentPath: string): string {
  if (typeof to === 'string') {
    if (to.startsWith('#')) return currentPath + to
    if (locale !== 'en' || !to.startsWith('/') || to.startsWith('//')) return to

    const [pathname, suffix] = splitSuffix(to)
    return alternateLocalePath(pathname, 'en') + suffix
  }

  const rawPath = to.path ?? (to.name ? namedPath(to.name, locale, to.slug) : undefined) ?? currentPath
  const [pathname, embeddedSuffix] = splitSuffix(rawPath)
  const localizedPath = to.path && locale === 'en'
    ? alternateLocalePath(pathname, 'en')
    : pathname

  return localizedPath + buildSuffix(embeddedSuffix, to.query, to.hash)
}

export const RouterLink = defineComponent({
  name: 'RouterLink',
  inheritAttrs: false,
  props: { to: { type: [String, Object], required: true } },
  setup(props, { slots, attrs }) {
    const route = useRoute()
    const href = computed(() => toHref(props.to as Destination, route.locale, route.path))
    return () => h('a', { ...attrs, href: href.value }, slots.default?.())
  },
})
