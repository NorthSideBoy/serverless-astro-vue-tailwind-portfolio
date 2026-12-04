<script setup lang="ts">
import { computed } from 'vue'
import type { MediaKind } from '@/lib/admin/mediaApi'
import { storageFilterFor, storageRootFor } from '@/lib/admin/storage'
import AdminDialog from '../ui/AdminDialog.vue'
import StorageBrowser from './StorageBrowser.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  open: boolean
  kind: MediaKind
  currentPath: string
  allowSvg?: boolean
  initialPrefix?: string
}>(), { allowSvg: true, initialPrefix: '' })

const emit = defineEmits<{
  select: [path: string]
  close: []
  upload: []
}>()

const filter = computed(() => storageFilterFor(props.kind))
const rootPrefix = computed(() => storageRootFor(props.kind))
const allowSvg = computed(() => props.kind === 'svg' || props.allowSvg)
const description = computed(() => {
  if (props.kind === 'file') return 'Solo documentos PDF.'
  if (props.kind === 'svg') return 'Solo iconos SVG.'
  return 'Solo imágenes.'
})

function choose(path: string) {
  emit('select', path)
  emit('close')
}
</script>

<template>
  <AdminDialog
    :open="open"
    title="Elegir del almacenamiento"
    :description="description"
    size="lg"
    @close="emit('close')"
  >
    <StorageBrowser
      v-if="open"
      mode="pick"
      :filter="filter"
      :root-prefix="rootPrefix"
      :initial-prefix="initialPrefix"
      :current-path="currentPath"
      :allow-svg="allowSvg"
      @select="choose"
    />
    <template #footer>
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm mr-auto" @click="emit('upload')">
        <UiIcon name="upload" :size="12" /> Subir archivo
      </button>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="emit('close')">Cancelar</button>
    </template>
  </AdminDialog>
</template>

<style scoped>
@media (pointer: coarse) {
  .admin-btn--sm {
    min-height: 2.75rem;
  }
}
</style>
