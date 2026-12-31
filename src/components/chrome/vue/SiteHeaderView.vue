<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import { monogramFromName } from '@/data/identity'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import { alternateLocalePath } from '@/data/paths'
import { toHref } from '@/router/astroRouter'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

type Page = 'home' | 'projects' | 'blog' | 'article' | 'reviews' | 'review-access' | 'review-panel' | 'not-found'
const props = withDefaults(defineProps<{
  locale: Locale
  page?: Page
  path: string
  settings: SiteSettings
  cvFile?: string
}>(), { page: 'home' })

const copy = computed(() => content[props.locale])
const identity = computed(() => props.settings.identity)
const brandMark = computed(() => monogramFromName(identity.value.alternateName))
const home = computed(() => toHref({ name: 'home' }, props.locale, ''))
const target = (id: string) => {
  if (id === 'projects' && props.page === 'projects') {
    return toHref({ name: 'projects' }, props.locale, '')
  }
  if (id === 'blog' && (props.page === 'blog' || props.page === 'article')) {
    return toHref({ name: 'blog' }, props.locale, '')
  }
  return toHref({ name: 'home', hash: `#${id}` }, props.locale, '')
}
const current = (id: string) =>
  (id === 'projects' && props.page === 'projects')
  || (id === 'blog' && (props.page === 'blog' || props.page === 'article'))
const localeHref = (option: Locale) => alternateLocalePath(props.path, option)
const contactHref = computed(() => toHref({ name: 'home', hash: '#contact' }, props.locale, ''))
const cvHref = computed(() => props.cvFile?.trim() ?? '')
const cvFileName = computed(() => {
  const segment = cvHref.value.split(/[?#]/)[0]?.split('/').pop()
  return segment || 'cv.pdf'
})
</script>

<template>
  <div class="site-header-shell sticky top-0 z-50 @container">
    <header data-site-header class="site-header border-b border-transparent bg-page/75 backdrop-blur-md transition-colors duration-200" :data-page="page">
    <div class="shell flex h-[var(--header-bar-height)] items-center justify-between gap-4">
      <a :href="home" data-home-link class="group flex min-w-0 items-center gap-3" :aria-current="page === 'home' ? 'page' : undefined">
        <span class="shrink-0 font-serif text-[23px] font-black leading-none tracking-[-0.04em] text-ink transition group-hover:text-soft @xl:text-[25px]">{{ brandMark }}</span>
        <span class="flex min-w-0 flex-col gap-1 font-mono leading-none text-muted transition group-hover:text-ink">
          <span class="truncate text-[10px] font-medium tracking-[0.04em] @sm:text-[11px]">{{ identity.alternateName }}</span>
          <span class="truncate text-[10px] tracking-[0.04em]">{{ identity.personName }}</span>
        </span>
      </a>
      <nav class="ml-auto hidden shrink-0 items-center gap-4 whitespace-nowrap @xl:flex" :aria-label="copy.nav.navLabel">
        <a
          v-for="link in copy.nav.links"
          :key="link.id"
          :href="target(link.id)"
          :data-nav-id="link.id"
          :aria-current="current(link.id) ? 'page' : undefined"
          class="nav-link relative inline-flex min-h-11 min-w-11 items-center justify-center px-1 font-mono text-[11.5px] font-medium uppercase tracking-[0.07em] transition-colors"
          :class="current(link.id) ? 'text-soft' : 'text-muted hover:text-ink'"
        >
          {{ link.label }}
          <span data-nav-underline class="nav-underline absolute inset-x-0 -bottom-0.5 h-px origin-left bg-soft transition-transform duration-200" :class="current(link.id) ? 'scale-x-100' : 'scale-x-0'" aria-hidden="true" />
        </a>
      </nav>
      <div class="ml-2 flex shrink-0 items-center gap-1.5 @md:ml-6 @md:gap-2.5">
        <a
          :href="contactHref"
          class="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-panel/20 text-soft transition hover:border-soft hover:bg-panel/50 active:scale-[0.96]"
          :aria-label="copy.hero.secondaryAction"
          :title="copy.hero.secondaryAction"
        >
          <UiIcon name="mail" :size="15" />
        </a>
        <a
          v-if="cvHref"
          :href="cvHref"
          :download="cvFileName"
          target="_blank"
          rel="noopener"
          class="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full border border-line bg-panel/20 text-soft transition hover:border-soft hover:bg-panel/50 active:scale-[0.96] @sm:inline-flex"
          :aria-label="copy.experience.downloadCv"
          :title="copy.experience.downloadCv"
        >
          <UiIcon name="download" :size="15" />
        </a>
        <div class="hidden @md:block">
          <div class="inline-flex w-fit items-center rounded-full border border-line bg-panel/25 p-0.5" role="group" :aria-label="copy.nav.languageLabel">
            <a
              v-for="option in (['es', 'en'] as const)"
              :key="option"
              :href="localeHref(option)"
              data-locale-link
              class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] transition"
              :class="locale === option ? 'bg-soft/15 text-soft' : 'text-muted hover:text-ink'"
              :aria-current="locale === option ? 'true' : undefined"
            >{{ option }}</a>
          </div>
        </div>
        <div class="hidden @md:block">
          <button type="button" data-theme-toggle class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-panel/20 text-soft transition hover:border-soft hover:bg-panel/50 active:scale-[0.96]" :aria-label="copy.nav.themeToggle" :title="copy.nav.themeToggle">
            <span class="theme-toggle__icon theme-toggle__icon--sun"><UiIcon name="sun" :size="15" /></span>
            <span class="theme-toggle__icon theme-toggle__icon--moon"><UiIcon name="moon" :size="15" /></span>
          </button>
        </div>
        <button type="button" data-menu-toggle class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-panel/20 text-soft transition hover:border-soft @xl:hidden" aria-expanded="false" aria-controls="mobile-menu" :aria-label="copy.nav.openMenu" :data-open-label="copy.nav.openMenu" :data-close-label="copy.nav.closeMenu">
          <span data-menu-icon><UiIcon name="menu" :size="18" /></span><span data-close-icon hidden><UiIcon name="x" :size="18" /></span>
        </button>
      </div>
    </div>
    <div id="mobile-menu" data-mobile-menu role="dialog" aria-modal="true" :aria-label="copy.nav.navLabel" tabindex="-1" hidden class="mobile-menu absolute inset-x-0 top-full flex h-[calc(100dvh-var(--header-bar-height))] flex-col overflow-hidden border-b border-line bg-page @xl:hidden">
      <div v-if="cvHref" class="shell flex shrink-0 border-b border-line py-3 @sm:hidden">
        <a :href="cvHref" :download="cvFileName" target="_blank" rel="noopener" class="type-action inline-flex min-h-11 w-full items-center justify-center rounded-full border border-control px-4 text-soft transition hover:border-soft">{{ copy.experience.downloadCv }}</a>
      </div>
      <nav class="shell flex min-h-0 flex-1 flex-col overflow-y-auto py-5" :aria-label="copy.nav.navLabel">
        <a
          v-for="link in copy.nav.links"
          :key="link.id"
          :href="target(link.id)"
          :data-nav-id="link.id"
          :aria-current="current(link.id) ? 'page' : undefined"
          class="mobile-menu-link block border-b border-line py-4 font-display text-[22px] font-semibold tracking-[-0.01em] transition hover:text-soft"
          :class="current(link.id) ? 'text-soft' : 'text-ink'"
        >{{ link.label }}</a>
      </nav>
      <div class="shrink-0 border-t border-line bg-page @md:hidden">
        <div class="mobile-menu-controls shell flex items-center justify-between py-3">
          <div class="inline-flex w-fit items-center rounded-full border border-line bg-panel/25 p-0.5" role="group" :aria-label="copy.nav.languageLabel">
            <a
              v-for="option in (['es', 'en'] as const)"
              :key="option"
              :href="localeHref(option)"
              data-locale-link
              class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full px-3 py-2 font-mono text-[11px] font-medium uppercase tracking-[0.06em] transition"
              :class="locale === option ? 'bg-soft/15 text-soft' : 'text-muted hover:text-ink'"
              :aria-current="locale === option ? 'true' : undefined"
            >{{ option }}</a>
          </div>
          <button type="button" data-theme-toggle class="inline-flex h-11 w-11 items-center justify-center rounded-full border border-line bg-panel/20 text-soft transition hover:border-soft hover:bg-panel/50 active:scale-[0.96]" :aria-label="copy.nav.themeToggle" :title="copy.nav.themeToggle">
            <span class="theme-toggle__icon theme-toggle__icon--sun"><UiIcon name="sun" :size="15" /></span>
            <span class="theme-toggle__icon theme-toggle__icon--moon"><UiIcon name="moon" :size="15" /></span>
          </button>
        </div>
      </div>
    </div>
    </header>
  </div>
</template>

<style scoped>
.nav-link:focus-visible { outline-color: var(--c-soft); }
.site-header .shell { padding-inline: 24px; }
@container (min-width: 46rem) { .site-header .shell { padding-inline: 40px; } }
@container (min-width: 78rem) { .site-header .shell { padding-inline: 56px; } }
.site-header { --header-bar-height: 88px; }
@container (min-width: 78rem) { .site-header { --header-bar-height: 120px; } }
@media (max-height: 520px) { .site-header { --header-bar-height: 64px; } .mobile-menu-link { padding-block: 0.6rem; font-size: 17px; } .mobile-menu-controls { padding-block: 0.375rem; } }
.mobile-menu[hidden], [data-close-icon][hidden], [data-menu-icon][hidden] { display: none; }
@media (prefers-reduced-motion: no-preference) {
  .mobile-menu:not([hidden]):not([data-closing]) { animation: drawer-enter 180ms ease both; }
  .mobile-menu[data-closing] { animation: drawer-leave 180ms ease both; }
}
@keyframes drawer-enter { from { opacity: 0; transform: translateY(-8px); } to { opacity: 1; transform: none; } }
@keyframes drawer-leave { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(-8px); } }
</style>
