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
</script>

<template>
  <footer class="border-t border-line bg-page @container">
    <div class="shell py-14 @md:py-16 @xl:py-20">
      <div class="grid gap-10 @md:grid-cols-[1.4fr_1fr_1.1fr] @md:gap-12">
        <div>
          <a :href="home" data-home-link class="inline-flex items-center gap-3">
            <span class="font-serif text-[26px] font-black leading-none tracking-[-0.04em] text-ink">{{ mark }}</span>
            <span class="sr-only">{{ accessibleHomeLabel }}</span>
            <span class="h-3.5 w-px bg-line-strong/60" aria-hidden="true" />
            <span class="seal-glyph text-[19px] leading-none text-soft" aria-hidden="true">設計</span>
          </a>
          <p class="type-support mt-5 max-w-[320px] leading-[1.7] text-muted">{{ footer.tagline[locale] }}</p>
        </div>
        <div>
          <p class="mono-label text-muted">{{ copy.footer.sectionsLabel }}</p>
          <nav class="mt-4 flex flex-col items-start gap-2.5" :aria-label="copy.footer.sectionsLabel">
            <a v-for="link in copy.nav.links" :key="link.id" :href="sectionHref(link.id)" class="type-action text-muted transition hover:text-soft">{{ link.label }}</a>
          </nav>
        </div>
        <div class="min-w-0">
          <p class="mono-label text-muted">{{ copy.footer.contactLabel }}</p>
          <div class="mt-4 flex min-w-0 flex-col items-start gap-2.5">
            <a :href="`mailto:${contact.email}`" class="type-action max-w-full break-all text-muted transition hover:text-soft">{{ contact.email }}</a>
            <p class="type-support text-muted">{{ location.label[locale] }}</p>
            <p class="font-mono text-[10px] uppercase tracking-[0.05em] text-muted">{{ location.timezone }}</p>
            <p class="font-mono text-[10px] uppercase tracking-[0.05em] text-muted">{{ footer.meta }}</p>
          </div>
        </div>
      </div>
      <div class="mt-12 flex flex-col gap-5 border-t border-line pt-5 @sm:flex-row @sm:items-center @sm:justify-between">
        <p class="font-mono text-[10px] uppercase tracking-[0.05em] text-muted">{{ footer.copyright[locale] }}</p>
        <span class="seal-glyph hidden text-[17px] text-soft/80 @sm:block" aria-hidden="true">構</span>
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
