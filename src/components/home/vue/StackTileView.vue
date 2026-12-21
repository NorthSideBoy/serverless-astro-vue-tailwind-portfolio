<script setup lang="ts">
import { content, type Locale } from '@/data/content'
import type { StackTechnology } from '@/data/schemas/technology'
import TechIcon from '@/components/ui/vue/TechIcon.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

withDefaults(defineProps<{
  item: StackTechnology
  locale: Locale
  dotCorner?: boolean
}>(), { dotCorner: false })
</script>

<template>
  <component
    :is="item.href ? 'a' : 'div'"
    v-bind="item.href ? { href: item.href, target: '_blank', rel: 'noopener noreferrer' } : {}"
    class="stack-tile group/tile relative flex min-h-[96px] flex-col justify-between overflow-hidden border bg-section p-3 transition-[transform,border-color,background-color,box-shadow] duration-300 ease-out"
    :class="[
      item.core ? 'border-soft/40' : 'border-line',
      dotCorner ? 'dot-corner' : '',
      item.href ? 'hover:-translate-y-0.5 hover:bg-panel/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soft motion-reduce:transition-none motion-reduce:hover:translate-y-0' : '',
    ]"
    :style="{
      '--tech-color-dark': item.hoverColor?.dark ?? 'transparent',
      '--tech-color-light': item.hoverColor?.light ?? 'transparent',
    }"
  >
    <span
      class="stack-tile__line pointer-events-none absolute inset-x-0 top-0 h-px origin-left scale-x-0 transition-transform duration-300 group-hover/tile:scale-x-100 group-focus-visible/tile:scale-x-100 motion-reduce:transition-none"
      aria-hidden="true"
    />
    <div class="flex items-start justify-between gap-2">
      <TechIcon
        :name="item.icon ?? item.name"
        :path="item.resolvedIconPath"
        :custom-icon="item.customIcon"
        :size="24"
        class="stack-tile__icon h-6 w-6 text-icon transition-[transform,color,filter] duration-300 group-hover/tile:scale-110 group-focus-visible/tile:scale-110 motion-reduce:transition-none motion-reduce:group-hover/tile:scale-100 motion-reduce:group-focus-visible/tile:scale-100"
      />
      <div class="flex items-center gap-2">
        <span
          v-if="item.core"
          class="h-1.5 w-1.5 shrink-0 rounded-full bg-soft/80"
          aria-hidden="true"
        /><UiIcon
          v-if="item.href"
          name="arrow-up-right"
          :size="13"
          class="stack-tile__arrow text-muted transition-[color,transform] duration-300 motion-reduce:transition-none"
        />
      </div>
    </div>
    <div class="min-w-0">
      <p class="type-support break-words font-medium leading-tight text-ink">
        {{ item.name }}
      </p>
      <p class="mt-0.5 font-mono text-[10.5px] uppercase tracking-[0.06em] text-muted">
        {{ item.tag[locale] }}
      </p>
    </div>
    <span v-if="item.href" class="sr-only">({{ content[locale].ui.opensInNewTab }})</span>
  </component>
</template>

<style scoped>
.stack-tile {
  --tech-color: var(--tech-color-dark);
}
:global([data-theme='light']) .stack-tile {
  --tech-color: var(--tech-color-light);
}
.stack-tile:is(:hover, :focus-visible) {
  border-color: color-mix(in srgb, var(--tech-color) 60%, var(--c-line));
  box-shadow: 0 14px 30px -24px var(--tech-color);
}
.stack-tile:is(:hover, :focus-visible) .stack-tile__icon {
  color: var(--tech-color);
  filter: drop-shadow(0 2px 6px color-mix(in srgb, var(--tech-color) 65%, transparent));
}
.stack-tile:is(:hover, :focus-visible) .stack-tile__arrow {
  color: var(--tech-color);
  transform: translate(2px, -2px);
}
.stack-tile__line {
  background-color: var(--tech-color);
}
@media (prefers-reduced-motion: reduce) {
  .stack-tile:is(:hover, :focus-visible) .stack-tile__arrow {
    transform: none;
  }
}
</style>
