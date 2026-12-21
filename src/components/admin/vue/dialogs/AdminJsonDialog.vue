<script setup lang="ts">
import AdminDialog from '../ui/AdminDialog.vue'

const props = defineProps<{ open: boolean; error: string }>()
const emit = defineEmits<{ close: []; apply: [] }>()
const text = defineModel<string>('text', { default: '' })
</script>

<template>
  <AdminDialog :open="open" title="Editor JSON avanzado" size="lg" @close="emit('close')">
    <label class="sr-only" for="admin-json-editor">Documento JSON del registro</label>
    <textarea id="admin-json-editor" v-model="text" rows="22" class="admin-control w-full font-mono text-[12px] leading-relaxed" spellcheck="false" aria-describedby="admin-json-error" :aria-invalid="error ? 'true' : undefined" />
    <p v-if="error" id="admin-json-error" class="mt-2 text-[12px] text-danger" role="alert">{{ error }}</p>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="emit('close')">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="emit('apply')">Aplicar al borrador</button>
    </template>
  </AdminDialog>
</template>
