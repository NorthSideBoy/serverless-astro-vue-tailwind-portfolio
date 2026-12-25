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
import TechIcon from '@/components/ui/vue/TechIcon.vue'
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
const techById = computed(() => new Map(
  [...props.technologies].sort((a, b) => a.order - b.order).map(item => [item.id, item]),
))
type MethodLink = {
  key: string
  label: string
  href?: string
  icon: string
  resolvedIconPath: string | null
  customIcon?: string | null
  hoverColor: { dark: string; light: string }
}
const neutralHover = { dark: '#e6eef2', light: '#111820' }
function methodLinks(index: number): MethodLink[] {
  const item = copy.value.method[index]
  return (item?.tech ?? []).flatMap(reference => {
    const technology = techById.value.get(reference.id)
    if (!technology) return []
    return [{
      key: reference.id,
      label: reference.label ?? technology.name,
      href: technology.href,
      icon: technology.icon ?? technology.name,
      resolvedIconPath: technology.resolvedIconPath,
      customIcon: technology.customIcon,
      hoverColor: technology.hoverColor ?? neutralHover,
    }]
  })
}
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
                class="ai-method flex h-full flex-col bg-page p-6 transition-colors focus-within:bg-panel/10 @md:p-7"
                data-ai-method
                :style="{ '--ai-delay': `${index * 55}ms` }"
              >
                <div class="flex items-start justify-between gap-4">
                  <p class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-soft" aria-hidden="true">IA {{ number(index) }}</p>
                  <span class="mt-1.5 h-px w-8 bg-line-strong" aria-hidden="true" />
                </div>
                <h4 class="mt-4 max-w-[22ch] font-display text-[22px] font-semibold leading-[1.1] tracking-[-0.025em] text-ink @md:text-[26px]">{{ item.title }}</h4>
                <p class="type-copy-compact mt-3 max-w-[46ch] leading-[1.7] text-muted"><RichInline :nodes="item.description" :locale="locale" /></p>
                <ul v-if="methodLinks(index).length" class="mt-5 flex flex-wrap gap-x-4 gap-y-2.5">
                  <li v-for="link in methodLinks(index)" :key="link.key" class="inline-flex min-w-0">
                    <component
                      :is="link.href ? 'a' : 'span'"
                      v-bind="link.href ? { href: link.href, target: '_blank', rel: 'noopener noreferrer' } : {}"
                      class="ai-tool min-w-0"
                      :data-ai-link="link.key"
                      :style="{
                        '--tech-color-dark': link.hoverColor.dark,
                        '--tech-color-light': link.hoverColor.light,
                      }"
                    >
                      <TechIcon
                        :name="link.icon"
                        :path="link.resolvedIconPath"
                        :custom-icon="link.customIcon"
                        :size="16"
                        class="ai-tool__icon shrink-0"
                      />
                      <span class="min-w-0 break-words">{{ link.label }}</span>
                      <span v-if="link.href" class="sr-only">({{ ui.opensInNewTab }})</span>
                    </component>
                  </li>
                </ul>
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

.ai-tool {
  --tech-color: var(--tech-color-dark);
  display: inline-flex;
  min-width: 0;
  align-items: center;
  gap: 7px;
  margin: -2px -5px;
  padding: 2px 5px;
  border-radius: 2px;
  font-size: 13px;
  line-height: 1.45;
  color: color-mix(in srgb, var(--c-ink) 85%, var(--c-page));
  text-decoration: underline;
  text-decoration-color: transparent;
  text-decoration-thickness: 1px;
  text-underline-offset: 4px;
  transition:
    color 180ms ease,
    background-color 180ms ease,
    text-decoration-color 180ms ease,
    text-shadow 180ms ease;
}
:global([data-theme='light'] .ai-tool) {
  --tech-color: var(--tech-color-light);
}
.ai-tool:is(:hover, :focus-visible) {
  color: var(--tech-color);
  background-color: color-mix(in srgb, var(--tech-color) 8%, transparent);
  text-decoration-color: color-mix(in srgb, var(--tech-color) 65%, transparent);
  text-shadow: 0 0 14px color-mix(in srgb, var(--tech-color) 38%, transparent);
}
.ai-tool:focus-visible {
  outline: 2px solid var(--tech-color);
  outline-offset: 3px;
}
.ai-tool__icon {
  color: var(--c-icon);
  transition:
    color 180ms ease,
    filter 180ms ease,
    transform 180ms ease;
}
.ai-tool:is(:hover, :focus-visible) .ai-tool__icon {
  color: var(--tech-color);
  filter: drop-shadow(0 0 6px color-mix(in srgb, var(--tech-color) 65%, transparent));
  transform: scale(1.08);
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
      transform 520ms cubic-bezier(0.16, 1, 0.3, 1),
      background-color 180ms ease;
    transition-delay:
      var(--ai-delay, 0ms), var(--ai-delay, 0ms), 0ms;
  }
  .ai-method.is-armed,
  .ai-product.is-armed {
    opacity: 0;
    transform: translate3d(0, 10px, 0);
    transition: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ai-tool,
  .ai-tool__icon {
    transition: none;
  }
  .ai-tool:is(:hover, :focus-visible) .ai-tool__icon {
    transform: none;
  }
}
</style>
