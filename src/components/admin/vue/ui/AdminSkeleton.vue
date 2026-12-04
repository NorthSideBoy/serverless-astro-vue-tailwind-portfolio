<script setup lang="ts">
withDefaults(defineProps<{ rows?: number; compact?: boolean }>(), { rows: 4, compact: false })
</script>

<template>
  <div class="animate-pulse motion-reduce:animate-none" :class="compact ? 'space-y-2' : 'space-y-3'" aria-hidden="true">
    <div v-for="row in rows" :key="row" class="border border-line bg-panel/10" :class="compact ? 'h-10' : 'h-14'" />
  </div>
</template>
