<script setup lang="ts">
import Spinner from '@/components/ui/vue/Spinner.vue'

withDefaults(defineProps<{ label?: string }>(), { label: 'Cargando el editor…' })
</script>

<template>
  <div class="flex min-h-32 flex-col items-center justify-center gap-2.5 px-4 py-6 text-center text-[13px] text-muted" role="status" aria-live="polite">
    <Spinner size="md" />
    <span>{{ label }}</span>
  </div>
</template>
