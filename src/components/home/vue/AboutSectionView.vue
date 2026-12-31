<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import { monogramFromName } from '@/data/identity'
import { toHref } from '@/router/astroRouter'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'
import SealEyebrow from '@/components/ui/vue/SealEyebrow.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import RichBlocks from '@/components/ui/vue/RichBlocks.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'

const props = defineProps<{
  locale: Locale
  section: SiteSections['about']
  settings: SiteSettings
}>()
const about = computed(() => props.section[props.locale])
const copy = computed(() => content[props.locale])
const identity = computed(() => props.settings.identity)
const place = computed(() => props.settings.location.short)
const since = computed(() => `${copy.value.ui.identityPlate.since} · ${props.settings.location.timezone}`)
const plate = computed(() => copy.value.about.plate)
const personMark = computed(() => monogramFromName(identity.value.personName, 2))
const projectsHref = computed(() => toHref({ name: 'home', hash: '#projects' }, props.locale, ''))
const contactHref = computed(() => toHref({ name: 'home', hash: '#contact' }, props.locale, ''))
</script>

<template>
  <section id="about" class="dot-field--body relative section-pad bg-section" aria-labelledby="about-title">
    <span class="dot-extra" style="--dot-extra-top: 58%; --dot-field-strength: 54%;" aria-hidden="true" />
    <div class="shell">
      <div class="mb-12 flex items-center gap-4 @md:mb-16 @xl:mb-20">
        <p class="mono-label min-w-0 text-soft"><SealEyebrow :seal="sectionSeals.about" :label="about.eyebrow" /></p>
        <span class="h-px flex-1 bg-line" aria-hidden="true" />
      </div>

      <div class="grid items-start gap-12 @lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] @lg:gap-16 @xl:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)] @xl:gap-24">
        <div class="min-w-0 @lg:sticky @lg:top-32">
          <PlateFrame class="mx-auto w-full max-w-[400px] overflow-hidden @lg:max-w-none">
            <div class="about-plate dot-surface flex aspect-[4/5] w-full flex-col bg-page/20 p-6 @md:p-8">
              <div class="flex items-start justify-between gap-3 border-b border-line pb-4 font-mono text-[10px] tracking-[0.1em] text-muted">
                <span class="flex items-center gap-2"><span>{{ plate.header }}</span><span class="seal-glyph text-[22px] leading-none text-soft" aria-hidden="true">構</span></span>
                <span class="hidden max-w-[45%] truncate @md:inline">{{ place }}</span>
              </div>
              <div class="flex min-h-0 flex-1 flex-col items-center justify-center py-4 text-center">
                <svg aria-hidden="true" viewBox="0 0 360 220" class="about-monogram h-auto w-full max-w-[170px] @md:max-w-[290px]">
                  <defs>
                    <linearGradient id="about-monogram-fill" x1="45" y1="0" x2="315" y2="0" gradientUnits="userSpaceOnUse">
                      <stop offset="0" stop-color="var(--c-blue)" /><stop offset="1" stop-color="var(--c-aqua)" />
                    </linearGradient>
                    <pattern id="about-monogram-dots" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="3" cy="3" r="1.5" fill="var(--c-soft)" /></pattern>
                  </defs>
                  <text x="180" y="184" class="about-glyph" text-anchor="middle" fill="url(#about-monogram-fill)">{{ personMark }}</text>
                  <text x="180" y="184" class="about-glyph" text-anchor="middle" fill="url(#about-monogram-dots)">{{ personMark }}</text>
                </svg>
                <p class="mt-5 font-display text-[clamp(18px,2cqw,27px)] font-semibold leading-tight text-ink">{{ identity.personName }}</p>
                <p class="mt-2 max-w-[30ch] font-mono text-[10px] uppercase leading-[1.5] tracking-[0.08em] text-muted @md:text-[11px]">{{ identity.role[locale] }}</p>
              </div>
              <div class="flex items-end justify-between gap-3 border-t border-line pt-4">
                <span class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ since }}</span>
                <span class="max-w-[45%] truncate font-mono text-[10px] uppercase tracking-[0.1em] text-muted @md:hidden">{{ place }}</span>
              </div>
              <p class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1.5 border-t border-line/60 pt-3 font-mono text-[10px] uppercase leading-none tracking-[0.1em] text-muted">
                <span class="inline-flex items-center gap-1.5"><span class="seal-glyph text-[13px] text-soft" aria-hidden="true">構</span>{{ plate.structure }}</span>
                <span class="text-line-strong" aria-hidden="true">·</span>
                <span class="inline-flex items-center gap-1.5"><span class="seal-glyph text-[13px] text-soft" aria-hidden="true">設計</span>{{ plate.design }}</span>
              </p>
            </div>
          </PlateFrame>
        </div>

        <div data-reveal="header" class="section-marker section-signal min-w-0 max-w-[640px] @lg:pt-1 @xl:pt-3">
          <h2 id="about-title" class="type-about font-display font-bold leading-[1.02] tracking-[-0.035em] text-ink">
            {{ about.title }}
          </h2>
          <p class="mt-4 text-[clamp(18px,1.35cqw,22px)] leading-[1.55] text-ink/80">{{ identity.personName }}</p>
          <div class="type-copy mt-6 leading-[1.8] text-muted @md:mt-8">
            <RichBlocks :blocks="about.body" :locale="locale" />
          </div>
          <div class="mt-10 flex flex-wrap gap-x-8 gap-y-4 border-t border-line pt-7 @md:mt-12">
            <a :href="projectsHref" class="type-action inline-flex min-h-11 items-center gap-2 font-medium text-soft underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-soft">{{ about.projectsAction || copy.hero.primaryAction }} <UiIcon name="arrow-right" :size="16" /></a>
            <a :href="contactHref" class="type-action inline-flex min-h-11 items-center gap-2 font-medium text-soft underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-soft">{{ about.contactAction || copy.hero.secondaryAction }} <UiIcon name="arrow-right" :size="16" /></a>
          </div>
        </div>
      </div>

      <div v-if="about.facts.length" class="mt-14 @md:mt-20">
        <p class="mono-label text-muted">{{ about.factsTitle || copy.about.recordLabel }}</p>
        <dl class="mt-6 grid gap-px border-y border-line bg-line" :class="{ '@sm:grid-cols-2': about.facts.length > 1, '@lg:grid-cols-3': about.facts.length > 2 }">
          <div v-for="(fact, index) in about.facts" :key="index" class="about-fact min-w-0 bg-section px-4 py-4 @md:px-5">
            <dt class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ String(index + 1).padStart(2, '0') }} · {{ fact.label }}</dt>
            <dd class="mt-2.5 break-words type-support font-medium leading-relaxed text-ink">{{ fact.value }}</dd>
          </div>
        </dl>
      </div>

      <div v-if="about.roles.length" class="mt-10 @md:mt-12">
        <p class="mono-label text-muted">{{ about.rolesTitle || copy.about.rolesLabel }}</p>
        <div class="mt-6 grid gap-px border-y border-line bg-line" :class="{ '@sm:grid-cols-2': about.roles.length > 1, '@md:grid-cols-3': about.roles.length > 2 }">
          <article v-for="(role, index) in about.roles" :key="index" class="about-role bg-section px-4 py-5 @md:px-5">
            <div class="about-role__inner">
              <span class="font-mono text-[10.5px] text-muted">{{ String(index + 1).padStart(2, '0') }}</span>
              <h3 class="mt-2.5 font-display text-[16px] font-semibold tracking-[-0.01em] text-ink">{{ role.title }}</h3>
              <p class="mt-1.5 type-support leading-relaxed text-muted"><RichInline :nodes="role.description" :locale="locale" /></p>
            </div>
          </article>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.about-glyph { font-family: var(--font-serif); font-size: 230px; font-weight: 900; letter-spacing: -0.05em; }
@media (prefers-reduced-motion: no-preference) {
  .type-about { transition: opacity 480ms ease, transform 480ms ease; }
  .is-armed .type-about { opacity: 0; transform: translateY(7px); transition: none; }
}
</style>
