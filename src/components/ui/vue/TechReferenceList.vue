<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { TechnologyReference } from '@/data/schemas/technology'
import { useTechnologyCatalog } from '@/composables/useTechnologyCatalog'
import { toggleTechReferences } from '@/lib/techDisclosure'
import TechReference from './TechReference.vue'
import UiIcon from './UiIcon.vue'

const props = defineProps<{
  references: readonly TechnologyReference[]
  locale: Locale
  limit?: number
  listId?: string
}>()

const catalog = useTechnologyCatalog()
const items = computed(() => props.references.flatMap(({ id, label }) => {
  const technology = catalog?.value.get(id)
  if (technology) return [{ technology, label }]
  return label ? [{ technology: { id, name: label, resolvedIconPath: null }, label }] : []
}))
const remaining = computed(() => items.value.length - (props.limit ?? items.value.length))
const ui = computed(() => content[props.locale].ui)
</script>

<template>
  <div v-if="items.length" :id="listId" data-tech-list class="tech-list">
    <ul class="tech-list__items">
      <li
        v-for="({ technology, label }, index) in items"
        :key="technology.id"
        class="inline-flex min-w-0 items-center"
        :data-tech-extra="limit !== undefined && index >= limit ? '' : undefined"
      >
        <TechReference :technology="technology" :label="label" :locale="locale" />
        <!-- Keep the counter with the last visible reference when rows wrap. -->
        <button
          v-if="remaining > 0 && index + 1 === limit"
          type="button"
          data-tech-toggle
          aria-expanded="false"
          :aria-controls="listId"
          class="tech-list__toggle tech-list__more"
          @click="toggleTechReferences"
        >
          +{{ remaining }}<span class="sr-only"> {{ ui.showMoreTechnologies }}</span>
          <UiIcon name="chevron-down" :size="12" />
        </button>
      </li>
    </ul>
    <button
      v-if="remaining > 0"
      type="button"
      data-tech-collapse
      aria-expanded="true"
      :aria-controls="listId"
      class="tech-list__toggle tech-list__less"
      @click="toggleTechReferences"
    >
      {{ ui.showLess }} <UiIcon name="chevron-up" :size="12" />
    </button>
  </div>
</template>

<style scoped>
.tech-list {
  container: references / inline-size;
  min-width: 0;
}
.tech-list__items {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  gap: 6px 14px;
}
@container references (min-width: 420px) {
  .tech-list__items { column-gap: 16px; }
}
/* Reserve the space until a lazy project island can receive clicks. */
:global(astro-island[ssr] [data-tech-toggle]) {
  visibility: hidden;
}
/* Without scripting the full list remains available, with no inactive toggle. */
.tech-list__toggle {
  display: none;
  align-items: center;
  flex-shrink: 0;
  gap: 3px;
  min-height: 28px;
  min-width: 32px;
  justify-content: center;
  color: var(--c-muted);
  font: 500 13px/1.4 var(--font-sans);
  cursor: pointer;
  scroll-margin-block: 96px;
  font-variant-numeric: tabular-nums;
}
@media (scripting: enabled) {
  .tech-list__more[aria-expanded='false'] {
    display: inline-flex;
    margin-inline-start: 10px;
  }
  .tech-list:has([aria-expanded='false']) [data-tech-extra] {
    display: none;
  }
  .tech-list:has(.tech-list__more[aria-expanded='true']) .tech-list__less {
    display: flex;
    margin-top: 6px;
  }
}
.tech-list__toggle:is(:hover, :focus-visible) {
  color: var(--c-soft);
}
.tech-list__toggle:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}
@media (prefers-reduced-motion: no-preference) {
  .tech-list__toggle { transition: color 180ms cubic-bezier(0.16, 1, 0.3, 1); }
}
</style>
