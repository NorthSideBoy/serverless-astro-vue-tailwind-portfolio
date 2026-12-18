<script setup lang="ts">
withDefaults(defineProps<{
  path: string
  title: string
  description: string
  imageNote?: string
}>(), {
  imageNote: '',
})
</script>

<template>
  <div class="border border-line bg-panel/15 p-3" data-seo-preview>
    <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Vista previa en buscadores y redes</p>
    <div class="mt-2 border border-line bg-page/40 p-3">
      <p class="break-all font-mono text-[11px] text-muted">{{ path }}</p>
      <p class="mt-1 truncate font-display text-[16px] font-semibold text-soft">{{ title }}</p>
      <p class="mt-1.5 text-[12.5px] leading-relaxed text-muted">{{ description }}</p>
      <p v-if="imageNote" class="mt-2 font-mono text-[11px] uppercase tracking-[0.06em] text-muted">{{ imageNote }}</p>
    </div>
  </div>
</template>
