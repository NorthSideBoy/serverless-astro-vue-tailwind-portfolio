<script setup lang="ts">
withDefaults(defineProps<{
  items: { locale: 'es' | 'en'; label: string; attention?: boolean }[]
  label?: string
}>(), {
  label: 'Traducciones',
})
</script>

<template>
  <div class="flex flex-wrap items-center gap-2" role="status" aria-label="Estado de traducciones">
    <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{{ label }}</span>
    <span
      v-for="item in items"
      :key="item.locale"
      class="border px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em]"
      :class="item.attention ? 'border-soft/40 bg-soft/[0.05] text-soft' : 'border-line text-muted'"
    >{{ item.locale.toUpperCase() }} · {{ item.label }}</span>
  </div>
</template>
