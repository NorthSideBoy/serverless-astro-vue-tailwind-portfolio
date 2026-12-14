<script setup lang="ts">
import type { ArticleBlockType } from '@/data/schemas/article'
import { blockMeta, blockTypes } from '@/components/admin/lib/blocks'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

withDefaults(defineProps<{
  title?: string
  disabled?: ArticleBlockType[]
  types?: readonly ArticleBlockType[]
}>(), {
  title: 'Elige el tipo de bloque',
  disabled: () => [],
  types: () => blockTypes,
})
const emit = defineEmits<{ pick: [type: ArticleBlockType]; close: [] }>()
</script>

<template>
  <div class="border border-line bg-panel/30 p-2.5" role="group" :aria-label="title" @keydown.esc.stop.prevent="emit('close')">
    <div class="mb-2 flex items-center justify-between gap-2">
      <p class="text-[12px] text-muted">{{ title }}</p>
      <button type="button" class="admin-icon-btn h-6 w-6" aria-label="Cerrar selector de bloques" @click="emit('close')"><UiIcon name="x" :size="12" /></button>
    </div>
    <div class="grid grid-cols-[repeat(auto-fit,minmax(min(10rem,100%),1fr))] gap-1.5">
      <button
        v-for="type in types"
        :key="type"
        data-block-option
        type="button"
        class="flex items-start gap-2.5 border border-line bg-page/55 p-2.5 text-left transition hover:border-soft/60 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-line"
        :disabled="disabled.includes(type)"
        @click="emit('pick', type)"
      >
        <UiIcon :name="blockMeta[type].icon" :size="16" class="mt-0.5 shrink-0 text-soft" />
        <span class="min-w-0">
          <span class="block text-[12px] font-semibold text-ink">{{ blockMeta[type].label }}</span>
          <span v-if="type === 'embed' || type === 'callout'" class="mt-0.5 block text-[12px] leading-snug text-muted">{{ blockMeta[type].hint }}</span>
        </span>
      </button>
    </div>
  </div>
</template>
