<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'
import { toHref } from '@/router/astroRouter'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'

const props = defineProps<{ locale: Locale; section: SiteSections['services'] }>()
const copy = computed(() => props.section[props.locale])
const ui = computed(() => content[props.locale].ui)
const lead = computed(() => copy.value.primary[0])
const others = computed(() => copy.value.primary.slice(1))
const contactHref = computed(() => toHref({ name: 'home', hash: '#contact' }, props.locale, ''))
const number = (index: number) => String(index + 1).padStart(2, '0')
</script>

<template>
  <section id="services" class="service-register dot-field dot-field--body relative overflow-hidden section-pad border-t border-line bg-page" aria-labelledby="services-title">
    <span class="dot-extra" style="--dot-extra-focus: 0% 50%;" aria-hidden="true" />
    <span class="dot-extra" style="--dot-extra-top: 24%; --dot-extra-focus: 100% 50%; --dot-extra-height: 620px; --dot-field-strength: 60%;" aria-hidden="true" />
    <div class="shell">
      <SectionHeader :locale="locale" :seal="sectionSeals.services" :eyebrow="copy.eyebrow" :title="copy.title" :lead="copy.lead" title-id="services-title" signal />
      <PlateFrame>
        <div>
          <div class="flex items-center justify-between gap-4 border-b border-line px-5 py-3.5 @md:px-6">
            <p class="mono-label text-soft">{{ copy.primaryLabel || ui.mainServicesLabel }}</p>
            <p class="font-mono text-[10px] tracking-[0.1em] text-muted" aria-hidden="true">{{ number(copy.primary.length) }}</p>
          </div>
          <div class="grid gap-px bg-line">
            <article v-if="lead" data-service class="service-item service-item--lead grid gap-6 bg-page p-6 @md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)] @md:items-start @md:gap-10 @md:p-9" style="--service-delay:0ms">
              <div class="min-w-0">
                <p class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-soft">SRV {{ number(0) }}</p>
                <h3 class="mt-4 max-w-[20ch] font-display text-[24px] font-semibold leading-[1.04] tracking-[-0.03em] text-ink @md:text-[34px] @xl:text-[42px]">{{ lead.title }}</h3>
              </div>
              <div class="min-w-0 @md:border-l @md:border-line @md:pl-8">
                <p class="type-copy-compact max-w-[52ch] leading-[1.75] text-muted"><RichInline :nodes="lead.description" :locale="locale" /></p>
                <ul v-if="lead.scope.length > 0" class="mt-5 flex flex-wrap gap-x-4 gap-y-2">
                  <li v-for="scope in lead.scope" :key="scope" class="inline-flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.07em] text-muted"><span class="h-1 w-1 shrink-0 bg-soft/60" aria-hidden="true" />{{ scope }}</li>
                </ul>
              </div>
            </article>
            <div v-if="others.length" class="grid gap-px bg-line" :class="others.length === 3 ? '@lg:grid-cols-3' : others.length > 1 ? '@md:grid-cols-2' : ''">
              <article v-for="(service, index) in others" :key="index" data-service class="service-item flex h-full flex-col bg-page p-6 transition-colors hover:bg-panel/10 focus-within:bg-panel/10 @md:p-7" :style="{ '--service-delay': `${(index + 1) * 55}ms` }">
                <div class="flex items-start justify-between gap-4">
                  <p class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-soft">SRV {{ number(index + 1) }}</p>
                  <span class="mt-1.5 h-px w-8 bg-line-strong" aria-hidden="true" />
                </div>
                <h3 class="mt-4 max-w-[22ch] font-display text-[22px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink @md:text-[26px]">{{ service.title }}</h3>
                <p class="type-copy-compact mt-3 max-w-[46ch] leading-[1.7] text-muted"><RichInline :nodes="service.description" :locale="locale" /></p>
                <ul v-if="service.scope.length > 0" class="mt-5 flex flex-wrap gap-x-4 gap-y-2">
                  <li v-for="scope in service.scope" :key="scope" class="inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.07em] text-muted"><span class="h-1 w-1 shrink-0 bg-soft/60" aria-hidden="true" />{{ scope }}</li>
                </ul>
              </article>
            </div>
          </div>
          <div v-if="copy.complementary.length" class="border-t border-line bg-page">
            <div class="px-5 py-4 @md:px-6">
              <h3 id="services-complementary-title" class="mono-label text-soft">{{ copy.complementaryLabel || ui.additionalServicesLabel }}</h3>
            </div>
            <div class="grid gap-px bg-line" :class="{
              '@sm:grid-cols-2': copy.complementary.length > 1,
              '@xl:grid-cols-3': copy.complementary.length === 3,
              '@xl:grid-cols-4': copy.complementary.length >= 4,
            }">
              <article
                v-for="(service, index) in copy.complementary"
                :key="index"
                data-service
                class="service-item flex h-full flex-col bg-page p-4 transition-colors hover:bg-panel/10 focus-within:bg-panel/10 @md:p-5"
                :style="{ '--service-delay': `${Math.min((index + copy.primary.length) * 55, 220)}ms` }"
                :aria-labelledby="`service-${number(index + copy.primary.length)}`"
              >
                <div class="flex items-start justify-between gap-3">
                  <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">SRV {{ number(index + copy.primary.length) }}</p>
                  <span class="mt-1.5 h-px w-6 bg-line-strong" aria-hidden="true" />
                </div>
                <h4 :id="`service-${number(index + copy.primary.length)}`" class="mt-3.5 font-display text-[16px] font-semibold leading-[1.2] tracking-[-0.01em] text-ink">{{ service.title }}</h4>
                <p class="type-support mt-2 leading-[1.65] text-muted"><RichInline :nodes="service.description" :locale="locale" /></p>
                <ul v-if="service.scope.length" class="mt-4 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] uppercase text-muted">
                  <li v-for="(item, i) in service.scope" :key="i" class="max-w-full break-words">{{ item }}</li>
                </ul>
              </article>
            </div>
          </div>
        </div>
      </PlateFrame>
      <div class="mt-8 flex flex-col items-start gap-5 border-t border-line pt-7 @md:mt-10 @md:items-end @md:pt-8">
        <a :href="contactHref" class="btn-primary group w-full shrink-0 @sm:w-auto">{{ copy.ctaAction || ui.contactCta }} <UiIcon name="arrow-right" :size="15" class="transition group-hover:translate-x-0.5" /></a>
      </div>
    </div>
  </section>
</template>

<style scoped>
.service-item { height: 100%; }
.service-item--lead { background-color: color-mix(in srgb, var(--c-panel) 8%, var(--c-page)); }
.service-item--lead:hover { background-color: color-mix(in srgb, var(--c-panel) 16%, var(--c-page)); }
@media (prefers-reduced-motion: no-preference) {
  .service-item {
    transition:
      opacity 520ms cubic-bezier(0.16, 1, 0.3, 1),
      transform 520ms cubic-bezier(0.16, 1, 0.3, 1),
      background-color 180ms ease;
    transition-delay:
      var(--service-delay, 0ms), var(--service-delay, 0ms), 0ms;
  }
  .service-item.is-armed {
    opacity: 0;
    transform: translate3d(0, 10px, 0);
    transition: none;
  }
}
</style>
