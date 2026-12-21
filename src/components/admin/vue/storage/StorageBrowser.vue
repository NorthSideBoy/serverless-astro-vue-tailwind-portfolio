<script setup lang="ts">
import { ref, useTemplateRef, watch } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { adminRecordHref, type ModuleKey } from '@/components/admin/lib/collections'
import { formatDateTime, mediaUrl } from '@/components/admin/lib/format'
import type { StorageFilter } from '@/lib/admin/mediaApi'
import { formatBytes, isImageAsset, mediaName } from '@/lib/admin/storage'
import AdminEmptyState from '../ui/AdminEmptyState.vue'
import AdminPanel from '../ui/AdminPanel.vue'
import AdminSkeleton from '../ui/AdminSkeleton.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import { useStorageListing, type StorageBrowserProps } from './useStorageListing'
import { useStorageUpload } from './useStorageUpload'
import { PREVIOUS_VERSION_NOTICE, useStorageAssetActions } from './useStorageAssetActions'
import StorageDetailsDialog from './dialogs/StorageDetailsDialog.vue'
import StorageUploadDialog from './dialogs/StorageUploadDialog.vue'
import StorageRenameDialog from './dialogs/StorageRenameDialog.vue'
import StorageReplaceDialog from './dialogs/StorageReplaceDialog.vue'
import StorageRemoveDialog from './dialogs/StorageRemoveDialog.vue'

const props = withDefaults(defineProps<{
  mode?: 'manage' | 'pick'
  filter?: StorageFilter
  rootPrefix?: string
  initialPrefix?: string
  currentPath?: string
  allowSvg?: boolean
  refreshToken?: number
}>(), {
  mode: 'manage',
  filter: 'all',
  rootPrefix: '',
  initialPrefix: '',
  currentPath: '',
  allowSvg: true,
  refreshToken: 0,
})

const emit = defineEmits<{ select: [path: string]; trashed: []; navigate: [module: ModuleKey, id: string | null] }>()
const store = useAdminStore()
const resultsRegion = useTemplateRef<HTMLElement>('resultsRegion')
const dragActive = ref(false)

const listing = useStorageListing({
  props: () => ({
    mode: props.mode,
    filter: props.filter,
    rootPrefix: props.rootPrefix,
    initialPrefix: props.initialPrefix,
    currentPath: props.currentPath,
    allowSvg: props.allowSvg,
    refreshToken: props.refreshToken,
  }) as StorageBrowserProps,
  store,
  resultsRegion,
  select: (path) => emit('select', path),
  navigate: (module, id) => emit('navigate', module, id),
})

const {
  prefix,
  busy,
  cursor,
  loaded,
  error,
  search,
  sort,
  typeFilter,
  statusText,
  details,
  isPick,
  crumbs,
  showBreadcrumb,
  canGoUp,
  visibleFolders,
  visibleItems,
  isEmpty,
  noMatches,
  emptyDescription,
  usageFor,
  resetAndLoad,
  load,
  goTo,
  enterFolder,
  goUp,
  cardClick,
  choose,
  copyPath,
  openUsage,
} = listing

const upload = useStorageUpload({ store, listing })
const {
  uploadOpen,
  uploadFiles,
  uploadProgress,
  uploadName,
  uploadFolder,
  uploadBase,
  uploadBusy,
  uploadError,
  uploadAccept,
  uploadHint,
  uploadDescription,
  pickUpload,
  openUpload,
  closeUpload,
  setUploadFiles,
  submitUpload,
} = upload

const actions = useStorageAssetActions({
  store,
  listing,
  currentPath: () => props.currentPath,
  selected: (path) => emit('select', path),
  trashed: () => emit('trashed'),
})
const {
  renameOpen,
  renameSource,
  renameName,
  renameBusy,
  renameError,
  renameExtension,
  replaceOpen,
  replaceSource,
  replaceFile,
  replacePreview,
  replaceBusy,
  replaceError,
  replaceAccept,
  replaceCurrentSrc,
  removeOpen,
  removeSource,
  removeBusy,
  removeError,
  startRename,
  closeRename,
  submitRename,
  startReplace,
  closeReplace,
  setReplaceFile,
  submitReplace,
  startDelete,
  closeDelete,
  submitDelete,
} = actions

const previousVersionNotice = PREVIOUS_VERSION_NOTICE

function onDrop(event: DragEvent) {
  dragActive.value = false
  if (isPick.value) return
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (!files.length) return
  openUpload()
  setUploadFiles(files)
}

function onDragLeave(event: DragEvent) {
  const next = event.relatedTarget as Node | null
  if (!next || !(event.currentTarget as HTMLElement | null)?.contains(next)) dragActive.value = false
}

watch(uploadBase, () => {
  if (uploadOpen.value && !prefix.value) {
    uploadFiles.value = []
    uploadName.value = ''
    uploadError.value = ''
  }
})
</script>

<template>
  <div
    class="space-y-3"
    @dragenter.prevent="dragActive = !isPick"
    @dragover.prevent="dragActive = !isPick"
    @dragleave="onDragLeave"
    @drop.prevent="onDrop"
  >
    <p v-if="dragActive && !isPick" class="border border-dashed border-soft/60 bg-soft/[0.06] px-3 py-2 text-[12px] text-soft" role="status">
      Suelta los archivos para preparar la subida en esta carpeta.
    </p>
    <div class="flex flex-wrap items-center gap-2">
      <button
        v-if="canGoUp"
        type="button"
        class="admin-icon-btn shrink-0"
        aria-label="Subir de carpeta"
        title="Subir de carpeta"
        @click="goUp"
      >
        <UiIcon name="chevron-left" :size="15" />
      </button>
      <nav v-if="showBreadcrumb" class="flex min-w-0 flex-wrap items-center gap-1" aria-label="Ruta de carpetas">
        <template v-for="(crumb, index) in crumbs" :key="crumb.prefix || 'root'">
          <UiIcon v-if="index" name="chevron-right" :size="12" class="shrink-0 text-muted" />
          <span
            v-if="index === crumbs.length - 1"
            class="crumb max-w-[13rem] truncate px-2 py-1 font-mono text-[12px] uppercase tracking-[0.08em] text-ink"
            aria-current="page"
          >{{ crumb.label }}</span>
          <button
            v-else
            type="button"
            class="crumb max-w-[13rem] truncate px-2 py-1 font-mono text-[12px] uppercase tracking-[0.08em] text-muted transition hover:text-ink"
            @click="goTo(crumb.prefix)"
          >{{ crumb.label }}</button>
        </template>
      </nav>
      <label v-if="!isPick" class="block min-w-0 flex-1 basis-32 sm:ml-auto sm:flex-none">
        <span class="sr-only">Tipo de archivo</span>
        <select v-model="typeFilter" class="admin-control h-9 w-full text-[12px]" aria-label="Tipo de archivo">
          <option value="all">Todos</option>
          <option value="image">Imágenes</option>
          <option value="svg">SVG</option>
          <option value="file">Documentos</option>
        </select>
      </label>
      <label class="block min-w-0 flex-1 basis-32 sm:flex-none">
        <span class="sr-only">Ordenar archivos</span>
        <select v-model="sort" class="admin-control h-9 w-full text-[12px]" aria-label="Ordenar archivos">
          <option value="name">Nombre</option>
          <option value="newest">Más recientes</option>
          <option value="largest">Tamaño</option>
        </select>
      </label>
      <label class="relative block min-w-0 basis-full sm:max-w-[15rem] sm:flex-1 sm:min-w-[11rem]">
        <span class="sr-only">Buscar archivos</span>
        <UiIcon name="search" :size="14" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
        <input v-model="search" type="search" class="admin-control admin-control--search h-9 w-full pl-8 text-[12px]" placeholder="Buscar archivos" />
      </label>
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" @click="resetAndLoad(false)">
        <Spinner v-if="busy" size="xs" /><UiIcon v-else name="refresh-cw" :size="12" /> {{ busy ? 'Actualizando…' : 'Actualizar' }}
      </button>
      <button
        v-if="!isPick"
        type="button"
        class="admin-btn admin-btn--primary admin-btn--sm"
        :disabled="busy"
        aria-haspopup="dialog"
        @click="openUpload"
      >
        <UiIcon name="upload" :size="12" /> Subir archivos
      </button>
    </div>

    <p class="sr-only" role="status" aria-live="polite">{{ statusText }}</p>
    <p v-if="error" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ error }}</p>

    <div v-if="busy && !loaded">
      <p class="mb-3 flex items-center justify-center gap-2 text-[12px] text-muted" role="status"><Spinner size="sm" /> {{ statusText }}</p>
      <AdminSkeleton :rows="4" compact />
    </div>

    <div
      v-else
      ref="resultsRegion"
      tabindex="-1"
      role="region"
      :aria-label="`Archivos en ${prefix || 'la raíz'}`"
      :aria-busy="busy"
      class="space-y-3 outline-none"
    >
      <AdminPanel v-if="visibleFolders.length" title="Carpetas" aria-label="Carpetas" flush>
        <ul class="grid gap-px sm:grid-cols-2 xl:grid-cols-3">
          <li v-for="folder in visibleFolders" :key="folder.prefix" class="min-w-0 outline outline-line">
            <button
              type="button"
              class="flex min-h-11 w-full min-w-0 items-center gap-2.5 bg-section px-3 py-3 text-left transition hover:bg-panel/40"
              :aria-label="`Abrir carpeta ${folder.label}`"
              @click="enterFolder(folder)"
            >
              <UiIcon name="folder" :size="16" class="shrink-0 text-soft" />
              <span class="min-w-0 flex-1 truncate text-[12.5px] font-semibold text-ink" :title="folder.label">{{ folder.label }}</span>
              <UiIcon name="arrow-right" :size="13" class="shrink-0 text-muted" />
            </button>
          </li>
        </ul>
      </AdminPanel>

      <AdminPanel v-if="visibleItems.length" title="Archivos" aria-label="Archivos" flush>
        <ul class="grid gap-px sm:grid-cols-2 xl:grid-cols-3">
          <li
            v-for="asset in visibleItems"
            :key="asset.path"
            class="flex min-w-0 flex-col bg-section p-3 outline outline-line transition hover:bg-panel/20"
            :class="asset.path === currentPath ? 'border border-soft/60 bg-soft/[0.05]' : ''"
          >
            <button
              type="button"
              class="min-w-0 rounded-sm text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soft"
              :aria-haspopup="isPick ? undefined : 'dialog'"
              @click="cardClick(asset)"
            >
              <span class="sr-only">{{ isPick ? 'Usar' : 'Ver' }}</span>
              <span class="flex h-28 items-center justify-center bg-page/60">
                <img
                  v-if="isImageAsset(asset.path)"
                  :src="mediaUrl(asset.path)"
                  alt=""
                  loading="lazy"
                  class="max-h-full max-w-full object-contain"
                />
                <UiIcon v-else name="file" :size="28" class="text-muted" />
              </span>
              <span class="mt-2 block truncate text-[12px] font-semibold text-ink" :title="mediaName(asset.path)">{{ mediaName(asset.path) }}</span>
              <span class="mt-0.5 block truncate font-mono text-[12px] text-muted" :title="asset.path">{{ asset.path }}</span>
              <span class="mt-1 block text-[12px] text-muted">{{ formatBytes(asset.size) }} · {{ formatDateTime(asset.uploaded) }}</span>
              <span v-if="asset.path === currentPath" class="sr-only">Seleccionado</span>
            </button>
            <div class="mt-auto flex flex-wrap items-center gap-1.5 pt-2">
              <button v-if="isPick" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="choose(asset)">Usar</button>
              <a
                :href="mediaUrl(asset.path)"
                target="_blank"
                rel="noopener noreferrer"
                class="admin-btn admin-btn--quiet admin-btn--sm"
                :aria-label="`Abrir ${mediaName(asset.path)} en una pestaña nueva`"
              ><UiIcon name="external-link" :size="12" /> Abrir</a>
              <span v-if="asset.path === currentPath" class="font-mono text-[11px] uppercase tracking-[0.08em] text-soft">Seleccionado</span>
              <span v-else-if="usageFor(asset.path).length" class="ml-auto font-mono text-[11px] text-muted">{{ usageFor(asset.path).length }} {{ usageFor(asset.path).length === 1 ? 'uso' : 'usos' }}</span>
            </div>
          </li>
        </ul>
      </AdminPanel>

      <h2 v-if="isEmpty" class="sr-only">Contenido de la carpeta</h2>
      <AdminEmptyState
        v-if="isEmpty"
        icon="folder"
        :title="prefix ? 'Esta carpeta está vacía' : 'Almacenamiento vacío'"
        :description="emptyDescription"
      >
        <button v-if="!isPick" type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="openUpload">
          <UiIcon name="upload" :size="12" /> Subir archivo
        </button>
      </AdminEmptyState>

      <p v-if="noMatches" role="status" class="border border-line bg-panel/20 px-3 py-2 text-[12px] text-muted">
        Sin resultados. Prueba otra búsqueda.
      </p>

      <div v-if="cursor" class="flex justify-center">
        <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" @click="load(true)">
          <Spinner v-if="busy" size="xs" />
          {{ busy ? 'Cargando…' : 'Cargar más' }}
        </button>
      </div>
    </div>
  </div>

  <template v-if="!isPick">
    <StorageDetailsDialog
      :open="Boolean(details)"
      :asset="details"
      :current-path="currentPath"
      :usages="details ? usageFor(details.path) : []"
      @close="details = null"
      @copy="copyPath"
      @rename="startRename"
      @replace="startReplace"
      @remove="startDelete"
      @open-usage="openUsage"
    />
    <StorageUploadDialog
      v-model:base="uploadBase"
      v-model:name="uploadName"
      v-model:folder="uploadFolder"
      :open="uploadOpen"
      :description="uploadDescription"
      :busy="uploadBusy"
      :progress="uploadProgress"
      :error="uploadError"
      :accept="uploadAccept"
      :hint="uploadHint"
      :files="uploadFiles"
      :show-base="!prefix"
      @close="closeUpload"
      @submit="submitUpload"
      @pick-files="setUploadFiles"
    />
    <StorageRenameDialog
      v-model:name="renameName"
      :open="renameOpen"
      :source-path="renameSource?.path ?? ''"
      :busy="renameBusy"
      :error="renameError"
      :extension="renameExtension"
      :notice="previousVersionNotice"
      @close="closeRename"
      @submit="submitRename"
    />
    <StorageReplaceDialog
      :open="replaceOpen"
      :source="replaceSource"
      :file="replaceFile"
      :preview="replacePreview"
      :busy="replaceBusy"
      :error="replaceError"
      :accept="replaceAccept"
      :current-src="replaceCurrentSrc"
      :notice="previousVersionNotice"
      @close="closeReplace"
      @pick-file="setReplaceFile"
      @submit="submitReplace"
    />
    <StorageRemoveDialog
      :open="removeOpen"
      :source="removeSource"
      :busy="removeBusy"
      :error="removeError"
      :usages="removeSource ? usageFor(removeSource.path) : []"
      @close="closeDelete"
      @confirm="submitDelete"
    />
  </template>
</template>
