<script setup lang="ts">
import AdminDialog from '../ui/AdminDialog.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  open: boolean
  singular: string
  recordId: string
  heading: string
  busy: boolean
  blockers: string[]
}>()
const emit = defineEmits<{ close: []; confirm: [] }>()
</script>

<template>
  <AdminDialog :open="open" :title="`Eliminar ${singular.toLowerCase()}`" :description="recordId" @close="emit('close')">
    <div v-if="busy" class="flex items-center gap-2 text-[13px] text-muted" role="status"><Spinner size="sm" /> Comprobando relaciones…</div>
    <div v-else-if="blockers.length" class="space-y-2">
      <p class="text-[13px] text-danger">No se puede eliminar todavía. Estas referencias lo bloquean:</p>
      <ul class="list-inside list-disc space-y-1 border border-danger/25 bg-danger/[0.04] p-3 text-[12px] leading-relaxed text-muted">
        <li v-for="blocker in blockers" :key="blocker">{{ blocker }}</li>
      </ul>
    </div>
    <div v-else class="space-y-2 text-[13px] leading-relaxed text-muted">
      <p>Se eliminará <strong class="text-ink">{{ heading }}</strong>.</p>
      <p>No se puede deshacer.</p>
    </div>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="emit('close')">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="busy || blockers.length > 0" @click="emit('confirm')">
        <UiIcon name="trash" :size="13" /> Eliminar definitivamente
      </button>
    </template>
  </AdminDialog>
</template>
