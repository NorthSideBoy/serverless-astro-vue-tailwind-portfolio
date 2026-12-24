<script setup lang="ts">
import type { Locale } from '@/data/content'
import type { StackGroup } from '@/data/schemas/stackGroup'
import type { StackTechnology } from '@/data/schemas/technology'
import StackTileView from './StackTileView.vue'

defineProps<{
  group: StackGroup
  items: StackTechnology[]
  groupIndex?: number
  locale: Locale
}>()
</script>

<template>
  <section
    data-stack-group
    class="stack-group grid gap-4 @lg:grid-cols-[200px_minmax(0,1fr)] @lg:gap-10"
    :aria-labelledby="`stack-group-${group.id}`"
  >
    <header class="stack-group__header @lg:border-r @lg:border-line @lg:pr-8">
      <p class="font-mono text-[10px] tracking-[0.12em] text-soft" aria-hidden="true">
        {{ String((groupIndex ?? 0) + 1).padStart(2, '0') }}
      </p>
      <h3
        :id="`stack-group-${group.id}`"
        class="mt-1.5 font-display text-[17px] font-semibold uppercase tracking-[0.03em] text-ink @md:text-[18px]"
      >
        {{ group.name[locale] }}
      </h3>
      <p class="type-support mt-1.5 leading-[1.6] text-muted @lg:mt-2.5">
        {{ group.description[locale] }}
      </p>
    </header>
    <ul
      class="grid grid-cols-2 gap-2 @sm:grid-cols-3 @lg:gap-2.5"
      :class="items.length > 10 ? '@lg:grid-cols-4' : '@lg:grid-cols-5'"
    >
      <li
        v-for="(item, itemIndex) in items"
        :key="item.id"
        class="stack-tile-cell"
        :style="{ '--tile-delay': `${60 + Math.min(itemIndex * 35, 175)}ms` }"
      >
        <StackTileView
          :item="item"
          :locale="locale"
          :dot-corner="(groupIndex ?? 0) === 0 && itemIndex === 0"
        />
      </li>
    </ul>
  </section>
</template>

<style scoped>
@media (prefers-reduced-motion: no-preference) {
  .stack-group__header,
  .stack-tile-cell {
    transition:
      opacity 460ms cubic-bezier(0.16, 1, 0.3, 1),
      transform 460ms cubic-bezier(0.16, 1, 0.3, 1);
    transition-delay: var(--tile-delay, 0ms);
  }
  .stack-group.is-armed .stack-group__header,
  .stack-group.is-armed .stack-tile-cell {
    opacity: 0;
    transform: translate3d(0, 9px, 0);
    transition: none;
  }
}
</style>
