<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import { homeLabel, monogramFromName } from '@/data/identity'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import { alternateLocalePath } from '@/data/paths'
import { toHref } from '@/router/astroRouter'

type Page = 'home' | 'projects' | 'blog' | 'article' | 'reviews' | 'review-access' | 'review-panel' | 'not-found'
const props = withDefaults(defineProps<{
  locale: Locale
  page?: Page
  path: string
  settings: SiteSettings
  cvFile?: string
}>(), { page: 'home' })

const copy = computed(() => content[props.locale])
const contact = computed(() => props.settings.contact)
const location = computed(() => props.settings.location)
const footer = computed(() => props.settings.footer)
const mark = computed(() => monogramFromName(props.settings.identity.personName, 2))
const accessibleHomeLabel = computed(() => homeLabel(props.settings.identity, props.locale))
const home = computed(() => toHref({ name: 'home' }, props.locale, ''))
const sectionHref = (id: string) => toHref({ name: 'home', hash: `#${id}` }, props.locale, '')
const localeHref = (option: Locale) => alternateLocalePath(props.path, option)
const cvHref = computed(() => props.cvFile?.trim() ?? '')
const reviewsHref = computed(() => toHref({ name: 'reviews' }, props.locale, ''))
const whatsappHref = computed(() => `https://wa.me/${props.settings.contact.whatsapp}`)
function target(id: string): string {
  if (id === 'projects' && props.page === 'projects') return toHref({ name: 'projects' }, props.locale, '')
  if (id === 'blog' && (props.page === 'blog' || props.page === 'article')) return toHref({ name: 'blog' }, props.locale, '')
  return sectionHref(id)
}
const isCurrent = (id: string) =>
  (id === 'projects' && props.page === 'projects')
  || (id === 'blog' && (props.page === 'blog' || props.page === 'article'))
</script>

<template>
  <footer class="border-t border-line bg-page @container">
    <div class="shell py-14 @md:py-16 @xl:py-20">
      <div class="grid gap-10 @md:grid-cols-2 @md:gap-12 @lg:grid-cols-[1.25fr_1.3fr_1fr]">
        <div class="@md:order-1">
          <a :href="home" data-home-link class="inline-flex min-h-11 items-center gap-3">
            <span class="type-card-title font-serif font-black leading-none tracking-[-0.04em] text-ink">{{ mark }}</span>
            <span class="sr-only">{{ accessibleHomeLabel }}</span>
            <span class="h-3.5 w-px bg-line-strong/60" aria-hidden="true" />
            <span class="seal-glyph text-xl leading-none text-soft" aria-hidden="true">設計</span>
          </a>
          <p class="type-support mt-5 max-w-[320px] leading-[1.7] text-muted">{{ footer.tagline[locale] }}</p>
        </div>
        <div class="@md:order-3 @md:col-span-2 @lg:order-2 @lg:col-span-1">
          <p class="mono-label text-muted">{{ copy.footer.sectionsLabel }}</p>
          <nav class="mt-4 grid grid-cols-2 gap-x-6 gap-y-0 @md:grid-cols-5 @md:gap-x-4 @lg:grid-cols-2 @lg:gap-x-8" :aria-label="copy.footer.sectionsLabel">
            <a
              v-for="link in copy.nav.links"
              :key="link.id"
              :href="target(link.id)"
              :aria-current="isCurrent(link.id) ? 'page' : undefined"
              class="type-action flex min-h-11 items-center transition"
              :class="isCurrent(link.id) ? 'text-soft' : 'text-muted hover:text-soft'"
            >{{ link.label }}</a>
            <a
              :href="reviewsHref"
              :aria-current="page === 'reviews' ? 'page' : undefined"
              class="type-action flex min-h-11 items-center transition"
              :class="page === 'reviews' ? 'text-soft' : 'text-muted hover:text-soft'"
            >{{ copy.footer.reviewsLabel }}</a>
          </nav>
        </div>
        <div class="min-w-0 @md:order-2 @lg:order-3">
          <p class="mono-label text-muted">{{ copy.footer.contactLabel }}</p>
          <div class="mt-4 flex min-w-0 flex-col items-start gap-1">
            <a :href="`mailto:${contact.email}`" class="type-action inline-flex min-h-11 max-w-full items-center break-all text-muted transition hover:text-soft">{{ contact.email }}</a>
            <a :href="whatsappHref" target="_blank" rel="noopener noreferrer" class="type-action inline-flex min-h-11 min-w-11 items-center text-muted transition hover:text-soft">{{ copy.ui.whatsappLink }} · {{ contact.phone }}<span class="sr-only"> ({{ copy.ui.opensInNewTab }})</span></a>
            <a v-if="cvHref" :href="cvHref" target="_blank" rel="noopener" type="application/pdf" class="type-action inline-flex min-h-11 min-w-11 items-center text-muted transition hover:text-soft">{{ copy.ui.viewCvLabel }}<span class="sr-only"> ({{ copy.ui.opensInNewTab }})</span></a>
            <p class="type-support mt-1.5 text-muted">{{ location.label[locale] }}</p>
            <p class="type-meta font-mono uppercase tracking-[0.05em] text-muted">{{ location.timezone }}</p>
            <p class="type-meta font-mono uppercase tracking-[0.05em] text-muted">{{ footer.meta }}</p>
          </div>
        </div>
      </div>
      <div class="mt-12 flex flex-col gap-5 border-t border-line pt-5 @sm:flex-row @sm:items-center @sm:justify-between">
        <p class="type-meta font-mono uppercase tracking-[0.05em] text-muted">{{ footer.copyright[locale] }}</p>
        <span class="seal-glyph hidden text-xl text-soft/80 @sm:block" aria-hidden="true">構</span>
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
    </div>
  </footer>
</template>
