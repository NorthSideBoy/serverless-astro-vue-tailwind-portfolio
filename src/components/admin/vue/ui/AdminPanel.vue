<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  description?: string
  flush?: boolean
}>(), { title: '', description: '', flush: false })
</script>

<template>
  <section class="border border-line bg-panel/10">
    <header v-if="title || $slots.actions" class="flex flex-wrap items-start justify-between gap-3 border-b border-line px-4 py-3.5">
      <div class="min-w-0">
        <h2 v-if="title" class="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">{{ title }}</h2>
        <p v-if="description" class="mt-1 max-w-[70ch] text-[12.5px] leading-relaxed text-muted">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex items-center gap-2"><slot name="actions" /></div>
    </header>
    <div :class="flush ? '' : 'p-4'"><slot /></div>
  </section>
</template>
