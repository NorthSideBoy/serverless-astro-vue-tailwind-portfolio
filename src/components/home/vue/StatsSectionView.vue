<script setup lang="ts">
import { computed } from 'vue'
import { selectedIndex } from '@/data/sections/presentation'
import type { Locale } from '@/data/content'
import type { SiteSections } from '@/data/schemas/siteSection'

const props = defineProps<{ locale: Locale; section: SiteSections['hero'] }>()
const stats = computed(() => props.section[props.locale].stats)
</script>

<template>
  <div v-if="stats.length" data-stats class="border-b border-line bg-section">
    <div class="shell grid gap-x-6 gap-y-8 py-9 @md:gap-0 @md:py-11" :class="stats.length === 2 ? 'grid-cols-2' : 'grid-cols-1'">
      <div
        v-for="(stat, index) in stats"
        :key="index"
        :class="['@md:px-8', index > 0 ? '@md:border-l @md:border-line' : '@md:pl-0', index === stats.length - 1 && '@md:pr-0']"
      >
        <p :class="['break-words font-display text-[32px] font-bold leading-none tracking-[-0.04em] @md:text-[40px] @xl:text-[46px]', index === selectedIndex(stats, 1) ? 'text-soft' : 'text-ink']">
          <span :data-scramble="''" :data-delay="Math.min(index * 70, 210)">
            <span data-scramble-value class="sr-only">{{ stat.value }}</span>
            <span aria-hidden="true" class="tabular-nums">{{ stat.value }}</span>
          </span>
        </p>
        <p class="mt-2.5 max-w-[220px] font-mono text-[10px] leading-[1.55] text-muted @md:text-[11px]">{{ stat.label }}</p>
      </div>
    </div>
  </div>
</template>
