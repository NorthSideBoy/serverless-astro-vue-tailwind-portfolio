<script setup lang="ts">
defineProps<{ message: string }>()
</script>

<template>
  <p class="m-4 border border-line bg-panel/10 p-4 text-[13px] leading-relaxed text-muted" role="status">
    {{ message }}
  </p>
</template>
