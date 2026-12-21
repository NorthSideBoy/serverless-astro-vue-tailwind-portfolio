<script setup lang="ts">
import type { CollectionName } from '@/data/schemas/registry'
import AdminDialog from '../ui/AdminDialog.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  open: boolean
  heading: string
  collection: CollectionName
  busy: boolean
  error: string
}>()
const emit = defineEmits<{ close: []; confirm: [] }>()
</script>

<template>
  <AdminDialog :open="open" title="Duplicar registro" size="sm" :dismissible="!busy" @close="emit('close')">
    <p class="text-[13px] leading-relaxed text-muted">
      Se guardará una copia independiente de <strong class="text-ink">{{ heading }}</strong>.
      <template v-if="collection === 'projects'"> El proyecto duplicado se guarda como privado y no destacado.</template>
      <template v-if="collection === 'articles'"> El artículo duplicado se guarda como borrador con un slug nuevo y sin fecha de publicación.</template>
    </p>
    <p v-if="error" class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger" role="alert">{{ error }}</p>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="emit('close')">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy" @click="emit('confirm')">
        <Spinner v-if="busy" size="xs" tone="on-primary" /><UiIcon v-else name="copy" :size="13" /> {{ busy ? 'Duplicando…' : 'Duplicar registro' }}
      </button>
    </template>
  </AdminDialog>
</template>
