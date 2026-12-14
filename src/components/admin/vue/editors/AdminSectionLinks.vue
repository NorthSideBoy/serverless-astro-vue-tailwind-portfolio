<script setup lang="ts">
defineProps<{ sections: Record<string, string> }>()

function jump(id: string) {
  const section = document.getElementById(id)
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ block: 'start', behavior: 'instant' })
}
</script>

<template>
  <nav aria-label="Ir a una sección del documento" class="admin-section-links mb-3 flex flex-wrap gap-x-4 gap-y-1">
    <button
      v-for="(label, id) in sections"
      :key="id"
      type="button"
      class="min-h-8 cursor-pointer text-[13px] font-medium text-soft underline-offset-4 hover:underline"
      :aria-controls="id"
      @click="jump(id)"
    >{{ label }}</button>
  </nav>
</template>
