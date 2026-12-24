<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'
import { sectionSeals } from '@/data/sections/presentation'
import { toHref } from '@/router/astroRouter'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{ locale: Locale; section: SiteSections['ai'] }>()
const copy = computed(() => props.section[props.locale])
const ui = computed(() => content[props.locale].ui)
const contactHref = computed(() => toHref({ name: 'home', hash: '#contact' }, props.locale, ''))
const number = (index: number) => String(index + 1).padStart(2, '0')
const count = computed(() => String(copy.value.method.length).padStart(2, '0'))
</script>

<template>
  <section id="ai" class="section-pad border-t border-line bg-page" aria-labelledby="ai-title">
    <div class="shell">
      <SectionHeader :locale="locale" :seal="sectionSeals.ai" :eyebrow="copy.eyebrow"
        :title="copy.title" :lead="copy.lead" title-id="ai-title" signal />

      <PlateFrame>
        <div>
          <div class="flex items-baseline justify-between gap-4 border-b border-line px-5 py-3.5 @md:px-6">
            <h3 id="ai-method-title" class="mono-label text-soft">{{ copy.methodTitle }}</h3>
            <p class="font-mono text-[10px] tracking-[0.1em] text-muted" aria-hidden="true">{{ count }}</p>
          </div>
          <div class="grid gap-px bg-line @md:grid-cols-2 @xl:grid-cols-3" aria-labelledby="ai-method-title">
            <article v-for="(item, index) in copy.method" :key="index" data-ai-method
              class="flex h-full flex-col bg-page p-5 @md:p-6 @xl:p-7">
              <p class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-soft">IA {{ number(index) }}</p>
              <h4 class="mt-3 max-w-[26ch] text-balance font-display text-[20px] font-semibold leading-[1.12] tracking-[-0.02em] text-ink @md:text-[22px]">{{ item.title }}</h4>
              <p class="type-copy-compact mt-3 max-w-[52ch] leading-[1.7] text-muted"><RichInline :nodes="item.description" :locale="locale" /></p>
            </article>
          </div>

          <div class="border-t border-line">
            <div class="flex items-baseline justify-between gap-4 px-5 py-3.5 @md:px-6">
              <h3 id="ai-tools-title" class="mono-label text-soft">{{ copy.toolsTitle }}</h3>
              <span class="h-px w-8 bg-line-strong" aria-hidden="true" />
            </div>
            <div class="grid gap-px border-t border-line bg-line @sm:grid-cols-2 @xl:grid-cols-4" aria-labelledby="ai-tools-title">
              <div v-for="(group, index) in copy.tools" :key="index" class="bg-page p-5 @md:p-6">
                <h4 class="font-mono text-[10.5px] uppercase leading-[1.4] tracking-[0.1em] text-soft">{{ group.label }}</h4>
                <ul class="mt-3 flex flex-wrap gap-x-4 gap-y-2">
                  <li v-for="tool in group.items" :key="tool"
                    class="inline-flex items-center gap-1.5 font-mono text-[11.5px] leading-[1.5] text-muted">
                    <span class="h-1 w-1 shrink-0 bg-soft/60" aria-hidden="true" />{{ tool }}
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div class="border-t border-line px-5 py-7 @md:px-6 @md:py-9">
            <div class="grid gap-7 @lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] @lg:gap-12">
              <div>
                <h3 class="max-w-[22ch] text-balance font-display text-[24px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink @md:text-[30px]">{{ copy.integrationsTitle }}</h3>
                <p v-if="copy.integrationsLead.length" class="mt-3 max-w-[48ch] leading-[1.7] text-muted"><RichInline :nodes="copy.integrationsLead" :locale="locale" /></p>
              </div>
              <div class="grid gap-x-8 gap-y-5 @md:grid-cols-2">
                <div v-for="(item, index) in copy.integrations" :key="index" data-ai-integration>
                  <h4 class="font-display text-[18px] font-semibold leading-[1.2] tracking-[-0.015em] text-ink">{{ item.title }}</h4>
                  <p class="type-support mt-1.5 max-w-[46ch] leading-[1.65] text-muted"><RichInline :nodes="item.description" :locale="locale" /></p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </PlateFrame>

      <div class="mt-8 flex flex-col items-start gap-5 border-t border-line pt-7 @md:mt-10 @md:items-end @md:pt-8">
        <a :href="contactHref" class="btn-primary group w-full shrink-0 @sm:w-auto">{{ copy.contactAction || ui.contactCta }} <UiIcon name="arrow-right" :size="15" class="transition group-hover:translate-x-0.5" /></a>
      </div>
    </div>
  </section>
</template>
