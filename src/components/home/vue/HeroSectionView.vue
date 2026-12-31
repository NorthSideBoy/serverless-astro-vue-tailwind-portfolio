<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import { toHref } from '@/router/astroRouter'
import SealEyebrow from '@/components/ui/vue/SealEyebrow.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'
import IdentityPlate from './IdentityPlate.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  locale: Locale
  section: SiteSections['hero']
  settings: SiteSettings
  cvFile?: string
}>()

const copy = computed(() => content[props.locale])
const hero = computed(() => props.section[props.locale])
const identity = computed(() => props.settings.identity)
const location = computed(() => props.settings.location)
const projectsHref = computed(() => toHref({ name: 'home', hash: '#projects' }, props.locale, ''))
const contactHref = computed(() => toHref({ name: 'home', hash: '#contact' }, props.locale, ''))
const availability = computed(() =>
  `${identity.value.availability[props.locale]} · ${location.value.short} (${location.value.timezone})`)
const cvHref = computed(() => props.cvFile?.trim() ?? '')
const cvFileName = computed(() => {
  const segment = cvHref.value.split(/[?#]/)[0]?.split('/').pop()
  return segment || 'cv.pdf'
})
</script>

<template>
  <section id="top" class="dot-field dot-field--lead relative overflow-hidden border-b border-line bg-page" aria-labelledby="hero-title">
    <div class="shell relative">
      <div class="grid items-start gap-12 pb-16 pt-[76px] @md:gap-14 @md:pb-20 @md:pt-[100px] @xl:grid-cols-[minmax(0,1fr)_400px] @xl:gap-20 @xl:pb-[168px] @xl:pt-12">
        <div data-reveal="hero" class="hero-copy min-w-0 max-w-[640px]">
          <div class="flex items-center gap-3">
            <p class="mono-label text-soft"><SealEyebrow :seal="sectionSeals.hero" :label="hero.eyebrow" /></p>
            <span class="h-px w-16 bg-line-strong/70" aria-hidden="true" />
          </div>
          <h1 id="hero-title" class="type-hero mt-5 font-serif font-black leading-[1.02] tracking-[-0.035em] text-ink @xl:mt-6">{{ identity.alternateName }}</h1>
          <p class="mt-3 font-display text-[18px] font-medium leading-tight text-ink/80 @md:text-[21px]">{{ identity.personName }}</p>
          <p class="mt-4 font-mono text-[12px] font-medium uppercase leading-relaxed tracking-[0.12em] text-ink/85 @md:text-[13px]">{{ identity.role[locale] }}</p>
          <p class="mt-5 max-w-[620px] text-[19px] leading-[1.55] text-muted @md:text-xl"><RichInline :nodes="hero.statement" :locale="locale" /></p>
          <div class="mt-8 flex flex-col flex-wrap gap-3 @sm:flex-row @sm:items-center">
            <a :href="projectsHref" class="btn-primary min-w-[196px]">{{ hero.projectsAction || copy.hero.primaryAction }}</a>
            <a :href="contactHref" class="btn-ghost min-w-[168px]">{{ hero.contactAction || copy.hero.secondaryAction }}</a>
            <a
              v-if="cvHref"
              :href="cvHref"
              :download="cvFileName"
              target="_blank"
              rel="noopener"
              class="type-action inline-flex min-h-11 items-center gap-2 px-2 text-soft underline decoration-line-strong underline-offset-4 transition-colors hover:decoration-soft"
            >
              <UiIcon name="download" :size="14" />{{ copy.experience.downloadCv }}
            </a>
          </div>
          <p class="mt-7 flex items-start gap-2.5 font-mono type-meta leading-relaxed text-muted">
            <span class="relative mt-[0.45em] flex h-2 w-2 shrink-0 items-center justify-center" aria-hidden="true">
              <span class="status-ping absolute inset-0 rounded-full bg-status/70" />
              <span class="h-2 w-2 rounded-full bg-status ring-4 ring-status/10" />
            </span>{{ availability }}
          </p>
        </div>
        <div class="flex justify-center @xl:justify-end"><IdentityPlate :locale="locale" :alt="copy.hero.imageAlt" :settings="settings" /></div>
      </div>
    </div>
  </section>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .hero-copy > * { animation: hero-rise 620ms cubic-bezier(0.2,0.7,0.2,1) both; }
  .hero-copy > *:nth-child(2) { animation-delay: 50ms; }
  .hero-copy > *:nth-child(3) { animation-delay: 100ms; }
  .hero-copy > *:nth-child(4) { animation-delay: 150ms; }
  .hero-copy > *:nth-child(5) { animation-delay: 200ms; }
  .hero-copy > *:nth-child(6) { animation-delay: 250ms; }
  .hero-copy > *:nth-child(7) { animation-delay: 300ms; }
  .hero-copy.is-armed > * { animation: none; opacity: 0; transform: translate3d(0,10px,0); }
  .hero-copy.is-armed .status-ping { animation: none; }
  .hero-copy:not(.is-armed) .status-ping { animation: status-ping 2.6s cubic-bezier(0,0,0.2,1) 3 forwards; }
}
@media (prefers-reduced-motion: reduce) { .status-ping { display: none; } }
@keyframes status-ping { 0% { transform: scale(1); opacity: 0.7; } 70%, 100% { transform: scale(2.6); opacity: 0; } }
@keyframes hero-rise { from { opacity: 0; transform: translateY(14px); } to { opacity: 1; transform: translateY(0); } }
</style>
