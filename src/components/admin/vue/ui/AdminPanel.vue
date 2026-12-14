<script setup lang="ts">
withDefaults(defineProps<{
  title?: string
  description?: string
  flush?: boolean
}>(), { title: '', description: '', flush: false })
</script>

<template>
  <section class="min-w-0 border border-line bg-panel/10">
    <header v-if="title || $slots.heading || $slots.actions" class="admin-panel-header flex flex-wrap items-start justify-between gap-3 border-b border-line bg-panel/10">
      <div class="min-w-0">
        <slot name="heading">
          <h2 v-if="title" class="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">{{ title }}</h2>
        </slot>
        <p v-if="description" class="mt-1 max-w-[70ch] text-[12.5px] leading-relaxed text-muted">{{ description }}</p>
      </div>
      <div v-if="$slots.actions" class="flex min-w-0 flex-wrap items-center gap-2"><slot name="actions" /></div>
    </header>
    <slot v-if="flush" />
    <div v-else class="p-4"><slot /></div>
  </section>
</template>
