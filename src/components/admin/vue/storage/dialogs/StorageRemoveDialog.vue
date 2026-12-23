<script setup lang="ts">
import { useId } from 'vue'
import type { MediaUsage } from '@/components/admin/lib/mediaUsage'
import type { MediaAsset } from '@/lib/admin/mediaApi'
import AdminDialog from '../../ui/AdminDialog.vue'

const props = defineProps<{
  open: boolean
  source: MediaAsset | null
  busy: boolean
  error: string
  usages: MediaUsage[]
}>()
const emit = defineEmits<{ close: []; confirm: [] }>()
const errorId = useId()
</script>

<template>
  <AdminDialog
    :open="open"
    title="Mover a la papelera"
    description="Se eliminará definitivamente en 30 días."
    size="sm"
    :dismissible="!busy"
    @close="emit('close')"
  >
    <div class="space-y-3">
      <p v-if="error" :id="errorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ error }}</p>
      <p class="break-all font-mono text-[12px] text-ink">{{ source?.path }}</p>
      <div v-if="usages.length" class="border border-line bg-panel/15 p-3">
        <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Usado en</p>
        <ul class="mt-1.5 list-inside list-disc text-[12px] leading-relaxed text-ink">
          <li v-for="usage in usages" :key="`${usage.module}:${usage.id}`">{{ usage.label }} <span class="text-muted">({{ usage.detail }})</span></li>
        </ul>
      </div>
      <p class="text-[12px] leading-relaxed text-muted">
        Solo se puede mover si ningún contenido lo usa. Se conserva 30 días en la papelera antes de borrarse definitivamente.
        El sitio publicado puede seguir usándolo hasta la próxima publicación.
      </p>
    </div>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="emit('close')">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="busy" :aria-describedby="error ? errorId : undefined" @click="emit('confirm')">
        {{ busy ? 'Moviendo…' : 'Mover a la papelera' }}
      </button>
    </template>
  </AdminDialog>
</template>
