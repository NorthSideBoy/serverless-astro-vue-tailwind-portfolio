<script setup lang="ts">
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import type { IconName } from '@/components/ui/icon-names'

withDefaults(defineProps<{
  icon?: IconName
  title: string
  description?: string
  compact?: boolean
}>(), { icon: 'layers', description: '', compact: false })
</script>

<template>
  <div class="flex flex-col items-start justify-center border border-dashed border-line-strong/70 bg-page/40" :class="compact ? 'gap-2 p-5' : 'gap-3 p-8 md:p-10'">
    <UiIcon :name="icon" :size="compact ? 20 : 26" class="text-soft" />
    <h3 class="font-display font-semibold tracking-[-0.01em] text-ink" :class="compact ? 'text-[15px]' : 'text-[19px]'">{{ title }}</h3>
    <p v-if="description" class="max-w-[52ch] text-[13px] leading-relaxed text-muted">{{ description }}</p>
    <div v-if="$slots.default" class="mt-1 flex flex-wrap items-center gap-2"><slot /></div>
  </div>
</template>
