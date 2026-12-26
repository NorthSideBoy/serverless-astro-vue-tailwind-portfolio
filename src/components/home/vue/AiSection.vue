<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'
import type { StackTechnology } from '@/data/schemas/technology'
import { sectionSeals } from '@/data/sections/presentation'
import { toHref } from '@/router/astroRouter'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import TechReferenceList from '@/components/ui/vue/TechReferenceList.vue'
import { provideTechnologyCatalog } from '@/composables/useTechnologyCatalog'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import AiIntegrationSketch from './AiIntegrationSketch.vue'

const props = withDefaults(defineProps<{
  locale: Locale
  section: SiteSections['ai']
  technologies?: readonly StackTechnology[]
}>(), { technologies: () => [] })

const copy = computed(() => props.section[props.locale])
const ui = computed(() => content[props.locale].ui)
const contactHref = computed(() => toHref({ name: 'home', hash: '#contact' }, props.locale, ''))
const pad = (value: number) => String(value).padStart(2, '0')
const number = (index: number) => pad(index + 1)
const sketches = ['agents', 'rag', 'text', 'vision', 'media', 'analytics'] as const
const sketchVariant = (index: number) => sketches[index] ?? 'generic'
provideTechnologyCatalog(() => props.technologies)
</script>

<template>
  <section
    id="ai"
    class="dot-field dot-field--body relative overflow-hidden section-pad border-t border-line bg-page"
    aria-labelledby="ai-title"
  >
    <span class="dot-extra" style="--dot-extra-focus: 0% 50%" aria-hidden="true" />
    <span
      class="dot-extra"
      style="--dot-extra-top: 58%; --dot-extra-focus: 100% 50%; --dot-extra-height: 760px; --dot-field-strength: 58%"
      aria-hidden="true"
    />
    <div class="shell">
      <SectionHeader
        :locale="locale"
        :seal="sectionSeals.ai"
        :eyebrow="copy.eyebrow"
        :title="copy.title"
        :lead="copy.lead"
        title-id="ai-title"
        signal
      />

      <div class="ai-subsections">
        <PlateFrame>
          <section class="ai-subsection" aria-labelledby="ai-method-title">
            <header class="ai-subsection__header">
              <div class="flex min-w-0 items-baseline gap-3 @md:gap-5">
                <span class="font-mono text-[10px] tracking-[0.12em] text-soft" aria-hidden="true">01</span>
                <h3 id="ai-method-title" class="font-display text-[24px] font-semibold leading-[1.08] tracking-[-0.025em] text-ink @md:text-[30px] @xl:text-[34px]">
                  {{ copy.methodTitle }}
                </h3>
              </div>
              <p class="font-mono text-[10px] tracking-[0.1em] text-muted" aria-hidden="true">{{ pad(copy.method.length) }}</p>
            </header>

            <div class="ai-methods" aria-labelledby="ai-method-title">
              <article
                v-for="(item, index) in copy.method"
                :key="index"
                class="ai-method flex h-full flex-col bg-page p-6 @md:p-7"
                data-ai-method
                :style="{ '--ai-delay': `${index * 55}ms` }"
              >
                <div class="flex items-start justify-between gap-4">
                  <p class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-soft" aria-hidden="true">IA {{ number(index) }}</p>
                  <span class="mt-1.5 h-px w-8 bg-line-strong" aria-hidden="true" />
                </div>
                <h4 class="mt-4 max-w-[22ch] font-display text-[22px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink @md:text-[26px]">{{ item.title }}</h4>
                <p class="type-copy-compact mt-3 max-w-[46ch] leading-[1.7] text-muted"><RichInline :nodes="item.description" :locale="locale" /></p>
                <TechReferenceList v-if="item.tech?.length" :references="item.tech" :locale="locale" class="mt-5" />
              </article>
            </div>
          </section>
        </PlateFrame>

        <PlateFrame>
          <section class="ai-subsection" aria-labelledby="ai-offer-title">
            <header class="ai-subsection__header">
              <div class="flex min-w-0 items-baseline gap-3 @md:gap-5">
                <span class="font-mono text-[10px] tracking-[0.12em] text-soft" aria-hidden="true">02</span>
                <h3 id="ai-offer-title" class="font-display text-[24px] font-semibold leading-[1.08] tracking-[-0.025em] text-ink @md:text-[30px] @xl:text-[34px]">
                  {{ copy.integrationsTitle }}
                </h3>
              </div>
              <p class="font-mono text-[10px] tracking-[0.1em] text-muted" aria-hidden="true">{{ pad(copy.integrations.length) }}</p>
            </header>

            <div class="px-5 py-7 @md:px-8 @md:py-9 @xl:px-10 @xl:py-10">
              <p v-if="copy.integrationsLead.length" class="max-w-[68ch] text-[16px] leading-[1.75] text-muted @md:text-[17px]">
                <RichInline :nodes="copy.integrationsLead" :locale="locale" />
              </p>

              <ol class="ai-products__list">
                <li v-for="(item, index) in copy.integrations" :key="index" class="ai-product" data-ai-integration :style="{ '--ai-delay': `${index * 55}ms` }">
                  <div class="min-w-0">
                    <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-soft" aria-hidden="true">IA {{ number(index) }}</p>
                    <h4 class="mt-2.5 max-w-[30ch] text-balance font-display text-[21px] font-semibold leading-[1.15] tracking-[-0.02em] text-ink @md:text-[25px]">
                      {{ item.title }}
                    </h4>
                    <p class="type-copy-compact mt-2.5 max-w-[62ch] leading-[1.7] text-muted">
                      <RichInline :nodes="item.description" :locale="locale" />
                    </p>
                  </div>
                  <AiIntegrationSketch :variant="sketchVariant(index)" />
                </li>
              </ol>

              <div class="mt-8 border-t border-line pt-7 @md:mt-10 @md:pt-8">
                <a :href="contactHref" class="btn-primary group w-full shrink-0 @sm:w-auto">
                  {{ copy.contactAction || ui.contactCta }}
                  <UiIcon name="arrow-right" :size="15" class="transition group-hover:translate-x-0.5" />
                </a>
              </div>
            </div>
          </section>
        </PlateFrame>
      </div>
    </div>
  </section>
</template>

<style scoped>
.ai-subsections {
  display: grid;
  gap: 32px;
}
.ai-subsection {
  min-width: 0;
  background-color: var(--c-page);
}
.ai-subsection__header {
  display: flex;
  min-height: 72px;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  border-bottom: 1px solid var(--c-line);
  padding: 18px 20px;
}
.ai-methods {
  display: grid;
  gap: 1px;
  background-color: var(--c-line);
}
.ai-products__list {
  margin: 32px 0 0;
  padding: 0;
  list-style: none;
  border-top: 1px solid var(--c-line);
}
.ai-product {
  padding-block: 28px;
  border-bottom: 1px solid var(--c-line);
}
.ai-product:last-child {
  border-bottom: 0;
}

@container (max-width: 23.5rem) {
  .ai-product {
    padding-block: 24px;
  }
}
@container (min-width: 40rem) {
  .ai-subsections { gap: 44px; }
  .ai-subsection__header { padding: 22px 32px; }
  .ai-methods { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .ai-product { padding-block: 34px; }
}
@container (min-width: 64rem) {
  .ai-subsections { gap: 56px; }
  .ai-subsection__header { padding: 26px 40px; }
  .ai-product { padding-block: 38px; }
}

@media (prefers-reduced-motion: no-preference) {
  .ai-method,
  .ai-product {
    transition:
      opacity 520ms cubic-bezier(0.16, 1, 0.3, 1),
      transform 520ms cubic-bezier(0.16, 1, 0.3, 1);
    transition-delay:
      var(--ai-delay, 0ms), var(--ai-delay, 0ms);
  }
  .ai-method.is-armed,
  .ai-product.is-armed {
    opacity: 0;
    transform: translate3d(0, 10px, 0);
    transition: none;
  }
}

</style>
