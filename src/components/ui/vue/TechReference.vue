<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { ReferenceTechnology } from '@/composables/useTechnologyCatalog'
import TechIcon from './TechIcon.vue'

const props = defineProps<{
  technology: ReferenceTechnology
  label?: string
  locale: Locale
}>()

// Incomplete drafts can reach the preview before URL validation.
const href = computed(() => {
  const url = props.technology.href
  return url && /^https:\/\//i.test(url) ? url : undefined
})
</script>

<template>
  <component
    :is="href ? 'a' : 'span'"
    v-bind="href ? { href, target: '_blank', rel: 'noopener noreferrer' } : {}"
    class="tech-reference"
    :data-tech-reference="technology.id"
    :style="{
      '--tech-color-dark': technology.hoverColor?.dark,
      '--tech-color-light': technology.hoverColor?.light,
    }"
  >
    <TechIcon
      :name="technology.icon ?? technology.name"
      :path="technology.resolvedIconPath"
      :custom-icon="technology.customIcon"
      :size="15"
      class="tech-reference__icon shrink-0"
    />
    <span class="tech-reference__label">{{ label ?? technology.name }}</span>
    <span v-if="href" class="sr-only"> ({{ content[locale].ui.opensInNewTab }})</span>
  </component>
</template>

<style scoped>
.tech-reference {
  --tech-color: light-dark(var(--tech-color-light, var(--c-soft)), var(--tech-color-dark, var(--c-soft)));
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  min-width: 0;
  scroll-margin-block: 96px;
  gap: 6px;
  font: 450 13px/1.4 var(--font-sans);
  color: color-mix(in srgb, var(--c-ink) 85%, var(--c-page));
}
@supports not (color: light-dark(black, white)) {
  .tech-reference { --tech-color: var(--c-soft); }
}
.tech-reference__icon {
  color: var(--c-icon);
}
.tech-reference__label {
  position: relative;
  min-width: 0;
  overflow-wrap: anywhere;
}
a.tech-reference .tech-reference__label::after {
  content: '';
  position: absolute;
  inset: auto 0 0;
  height: 1px;
  background: var(--tech-color);
  transform: scaleX(0);
  transform-origin: left;
}
a.tech-reference:is(:hover, :focus-visible) .tech-reference__label::after {
  transform: scaleX(1);
}
a.tech-reference:is(:hover, :focus-visible) .tech-reference__icon {
  color: var(--tech-color);
}
.tech-reference:focus-visible {
  outline: 2px solid var(--c-soft);
  outline-offset: 3px;
}
@media (prefers-reduced-motion: no-preference) {
  .tech-reference {
    --reference-ease: cubic-bezier(0.16, 1, 0.3, 1);
  }
  .tech-reference__label::after {
    transition: transform 180ms var(--reference-ease);
  }
  .tech-reference__icon {
    transition: color 180ms var(--reference-ease), transform 180ms var(--reference-ease);
  }
  a.tech-reference:is(:hover, :focus-visible) .tech-reference__icon {
    transform: scale(1.1);
  }
}
@media (forced-colors: active) {
  a.tech-reference .tech-reference__label {
    text-decoration: underline;
    text-underline-offset: 3px;
  }
}
</style>
