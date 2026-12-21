<script setup lang="ts">
import { computed } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import { adminRecordHref } from '@/components/admin/lib/collections'
import { formatDateTime, mediaUrl } from '@/components/admin/lib/format'
import type { MediaUsage } from '@/components/admin/lib/mediaUsage'
import type { MediaAsset } from '@/lib/admin/mediaApi'
import { extensionOf, formatBytes, isImageAsset, mediaName } from '@/lib/admin/storage'
import AdminDialog from '../../ui/AdminDialog.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  open: boolean
  asset: MediaAsset | null
  currentPath: string
  usages: MediaUsage[]
}>()
const emit = defineEmits<{
  close: []
  copy: [asset: MediaAsset]
  rename: [asset: MediaAsset]
  replace: [asset: MediaAsset]
  remove: [asset: MediaAsset]
  'open-usage': [event: MouseEvent, module: CollectionName, id: string]
}>()

const typeLabel = computed(() => {
  const asset = props.asset
  if (!asset) return ''
  return extensionOf(asset.path).toUpperCase() || asset.type || 'ARCHIVO'
})
</script>

<template>
  <AdminDialog
    :open="open"
    :title="asset ? mediaName(asset.path) : 'Archivo'"
    size="lg"
    @close="emit('close')"
  >
    <template v-if="asset">
      <div class="flex min-h-48 items-center justify-center border border-line bg-page/50 p-3">
        <img
          v-if="isImageAsset(asset.path)"
          :src="mediaUrl(asset.path)"
          :alt="`Vista previa de ${mediaName(asset.path)}`"
          class="max-h-[42dvh] max-w-full object-contain"
        />
        <UiIcon v-else name="file" :size="42" class="text-muted" />
      </div>
      <dl class="mt-3 grid gap-2 text-[12px] sm:grid-cols-2">
        <div class="border border-line bg-panel/15 p-2.5">
          <dt class="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">Ruta</dt>
          <dd class="mt-1 flex items-start gap-1.5">
            <span class="min-w-0 break-all font-mono text-[12px] text-ink">{{ asset.path }}</span>
            <button type="button" class="admin-icon-btn h-7 w-7 shrink-0" aria-label="Copiar ruta" title="Copiar ruta" @click="emit('copy', asset)">
              <UiIcon name="copy" :size="12" />
            </button>
          </dd>
        </div>
        <div class="border border-line bg-panel/15 p-2.5">
          <dt class="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">Tipo</dt>
          <dd class="mt-1 text-[12px] text-ink">{{ typeLabel }}</dd>
        </div>
        <div class="border border-line bg-panel/15 p-2.5">
          <dt class="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">Tamaño</dt>
          <dd class="mt-1 text-[12px] text-ink">{{ formatBytes(asset.size) }}</dd>
        </div>
        <div class="border border-line bg-panel/15 p-2.5">
          <dt class="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">Subido</dt>
          <dd class="mt-1 text-[12px] text-ink">{{ formatDateTime(asset.uploaded) }}</dd>
        </div>
      </dl>
      <div class="mt-3 border border-line bg-panel/15 p-3">
        <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Usado en</p>
        <ul v-if="usages.length" class="mt-1.5 divide-y divide-line">
          <li v-for="usage in usages" :key="`${usage.module}:${usage.id}`">
            <a
              :href="adminRecordHref(usage.module, usage.id)"
              class="flex min-h-10 items-center justify-between gap-3 py-2 text-[13px] text-ink hover:text-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soft"
              @click="emit('open-usage', $event, usage.module, usage.id)"
            >
              <span class="min-w-0 truncate">{{ usage.label }}</span>
              <span class="flex shrink-0 items-center gap-1.5 text-[12px] text-muted">{{ usage.detail }} <UiIcon name="arrow-right" :size="12" /></span>
            </a>
          </li>
        </ul>
        <p v-else class="mt-1.5 text-[12px] text-muted">Ningún contenido lo referencia.</p>
      </div>
      <p v-if="asset.path === currentPath" class="mt-3 border border-soft/40 bg-soft/[0.05] px-3 py-2 text-[12px] text-muted">
        Seleccionado en este campo.
      </p>
    </template>
    <template #footer>
      <template v-if="asset">
        <a
          :href="mediaUrl(asset.path)"
          target="_blank"
          rel="noopener noreferrer"
          class="admin-btn admin-btn--ghost admin-btn--sm"
          :aria-label="`Abrir ${mediaName(asset.path)} en una pestaña nueva`"
        ><UiIcon name="external-link" :size="12" /> Abrir</a>
        <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="emit('rename', asset)"><UiIcon name="pencil" :size="12" /> Renombrar</button>
        <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="emit('replace', asset)"><UiIcon name="refresh-cw" :size="12" /> Reemplazar</button>
        <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" @click="emit('remove', asset)"><UiIcon name="trash" :size="12" /> Eliminar</button>
      </template>
    </template>
  </AdminDialog>
</template>
