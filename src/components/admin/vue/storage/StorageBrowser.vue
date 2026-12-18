<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { buildMediaUsage } from '@/components/admin/lib/mediaUsage'
import { adminRecordHref, type ModuleKey } from '@/components/admin/lib/collections'
import { recordSummary } from '@/components/admin/lib/collections'
import { copyText, formatDateTime, mediaUrl } from '@/components/admin/lib/format'
import {
  MediaApiError,
  browseStorage,
  deleteMedia,
  renameStorage,
  replaceStorage,
  uploadStorage,
  type MediaAsset,
  type StorageFilter,
} from '@/lib/admin/mediaApi'
import {
  acceptForPath,
  acceptForPrefix,
  baseNameOf,
  breadcrumbs,
  extensionOf,
  formatBytes,
  isImageAsset,
  joinFolderPath,
  mediaName,
  parentPrefix,
  sanitizeStorageName,
  storageFolderLabel,
  uploadFormatHint,
} from '@/lib/admin/storage'
import AdminDialog from '../ui/AdminDialog.vue'
import AdminEmptyState from '../ui/AdminEmptyState.vue'
import AdminPanel from '../ui/AdminPanel.vue'
import AdminSkeleton from '../ui/AdminSkeleton.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'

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

const prefix = shallowRef(props.initialPrefix || props.rootPrefix)
const rows = shallowRef<MediaAsset[]>([])
const folders = shallowRef<{ prefix: string; name: string }[]>([])
const cursor = shallowRef<string | null>(null)
const busy = shallowRef(false)
const loaded = shallowRef(false)
const error = shallowRef('')
const search = shallowRef('')
const sort = shallowRef<'name' | 'newest' | 'largest'>('name')
const typeFilter = shallowRef<'all' | 'image' | 'svg' | 'file'>('all')
const dragActive = ref(false)
const statusText = shallowRef('')
const details = shallowRef<MediaAsset | null>(null)
const resultsRegion = useTemplateRef<HTMLElement>('resultsRegion')

const uploadOpen = shallowRef(false)
const uploadFiles = shallowRef<File[]>([])
const uploadProgress = ref('')
const uploadName = shallowRef('')
const uploadFolder = shallowRef('')
const uploadBase = shallowRef('images/')
const uploadBusy = shallowRef(false)
const uploadError = shallowRef('')
const uploadFileInput = useTemplateRef<HTMLInputElement>('uploadFileInput')
const uploadNameInput = useTemplateRef<HTMLInputElement>('uploadNameInput')

const renameOpen = shallowRef(false)
const renameSource = shallowRef<MediaAsset | null>(null)
const renameName = shallowRef('')
const renameBusy = shallowRef(false)
const renameError = shallowRef('')
const renameNameInput = useTemplateRef<HTMLInputElement>('renameNameInput')

const replaceOpen = shallowRef(false)
const replaceSource = shallowRef<MediaAsset | null>(null)
const replaceFile = shallowRef<File | null>(null)
const replacePreview = shallowRef('')
const replaceBusy = shallowRef(false)
const replaceError = shallowRef('')
const replaceFileInput = useTemplateRef<HTMLInputElement>('replaceFileInput')

const removeOpen = shallowRef(false)
const removeSource = shallowRef<MediaAsset | null>(null)
const removeBusy = shallowRef(false)
const removeError = shallowRef('')

const uploadErrorId = useId()
const renameErrorId = useId()
const replaceErrorId = useId()
const removeErrorId = useId()

let requestId = 0
let mounted = true
let focusResults = false

const previousVersionNotice = 'La ruta anterior se conserva siempre por seguridad. Bórrala tras desplegar el sitio; se moverá a la papelera.'

const isPick = computed(() => props.mode === 'pick')
const crumbs = computed(() => breadcrumbs(prefix.value, props.rootPrefix))
const showBreadcrumb = computed(() => crumbs.value.length > 1)
const canGoUp = computed(() => prefix.value !== props.rootPrefix && prefix.value.length > props.rootPrefix.length)
const query = computed(() => search.value.trim().toLocaleLowerCase())
const visibleFolders = computed(() => [...folders.value]
  .filter((folder) => `${folder.name} ${storageFolderLabel(folder.prefix)}`.toLocaleLowerCase().includes(query.value))
  .sort((a, b) => storageFolderLabel(a.prefix).localeCompare(storageFolderLabel(b.prefix)))
  .map((folder) => ({ ...folder, label: storageFolderLabel(folder.prefix) })))
const allowedItems = computed(() => rows.value
  .filter((asset) => props.allowSvg || !asset.path.toLowerCase().endsWith('.svg'))
  .filter((asset) => {
    if (typeFilter.value === 'all') return true
    const extension = extensionOf(asset.path).toLowerCase()
    if (typeFilter.value === 'svg') return extension === 'svg'
    if (typeFilter.value === 'file') return extension === 'pdf'
    return ['png', 'jpg', 'jpeg', 'webp', 'avif'].includes(extension)
  }))
const visibleItems = computed(() => [...allowedItems.value]
  .filter((asset) => asset.path.toLocaleLowerCase().includes(query.value))
  .sort((a, b) => {
    if (sort.value === 'newest') return new Date(b.uploaded).getTime() - new Date(a.uploaded).getTime()
    if (sort.value === 'largest') return b.size - a.size
    return mediaName(a.path).localeCompare(mediaName(b.path))
  }))
const mediaUsage = computed(() => buildMediaUsage(store.records))
function usageFor(path: string) {
  return mediaUsage.value.get(path) ?? []
}
const isEmpty = computed(() => loaded.value && !busy.value && !folders.value.length && !allowedItems.value.length)
const hasIncompatible = computed(() => rows.value.length > allowedItems.value.length)
const noMatches = computed(() => loaded.value && (folders.value.length > 0 || allowedItems.value.length > 0)
  && !visibleFolders.value.length && !visibleItems.value.length)
const uploadTargetPrefix = computed(() => joinFolderPath(prefix.value || uploadBase.value, uploadFolder.value))
const uploadAccept = computed(() => acceptForPrefix(uploadTargetPrefix.value))
const uploadHint = computed(() => uploadFormatHint(uploadTargetPrefix.value))
const uploadDescription = computed(() => {
  if (!prefix.value && !uploadFolder.value) return ''
  return `Destino: ${uploadTargetPrefix.value}`
})
const renameExtension = computed(() => renameSource.value ? extensionOf(renameSource.value.path) : '')
const replaceAccept = computed(() => replaceSource.value ? acceptForPath(replaceSource.value.path) : '')
const replaceCurrentSrc = computed(() => replaceSource.value ? mediaUrl(replaceSource.value.path) : '')
const emptyDescription = computed(() => {
  if (hasIncompatible.value) return 'No hay archivos válidos en esta carpeta.'
  return ''
})

function resetAndLoad(clear = false) {
  requestId++
  busy.value = false
  error.value = ''
  if (clear) {
    loaded.value = false
    rows.value = []
    folders.value = []
    cursor.value = null
  }
  void load()
}

watch(() => props.refreshToken, () => resetAndLoad(false))

async function load(more = false) {
  if (busy.value) return
  const run = ++requestId
  busy.value = true
  error.value = ''
  statusText.value = more ? 'Cargando más archivos…' : 'Cargando archivos…'
  try {
    const page = await browseStorage({
      prefix: prefix.value,
      filter: props.filter,
      cursor: more ? cursor.value ?? undefined : undefined,
    })
    if (!mounted || run !== requestId) return
    rows.value = more ? [...rows.value, ...page.items] : page.items
    folders.value = more
      ? [...new Map([...folders.value, ...page.folders].map((folder) => [folder.prefix, folder])).values()]
      : page.folders
    cursor.value = page.cursor
    loaded.value = true
    statusText.value = `${rows.value.length} ${rows.value.length === 1 ? 'archivo' : 'archivos'} y ${folders.value.length} ${folders.value.length === 1 ? 'carpeta' : 'carpetas'} cargados.`
    if (focusResults && !more) {
      focusResults = false
      await nextTick()
      resultsRegion.value?.focus()
    }
  } catch (cause) {
    if (mounted && run === requestId) {
      error.value = cause instanceof Error ? cause.message : 'No se pudo consultar el almacenamiento.'
      statusText.value = ''
      if (!more) {
        loaded.value = false
        rows.value = []
        folders.value = []
        cursor.value = null
      }
    }
  } finally {
    if (mounted && run === requestId) busy.value = false
  }
}

watch(() => [props.rootPrefix, props.filter, props.initialPrefix] as const, ([root, , initial]) => {
  prefix.value = initial || root
  search.value = ''
  details.value = null
  focusResults = false
  resetAndLoad(true)
}, { immediate: true })

watch(() => props.currentPath, () => {
  if (details.value?.path === props.currentPath) details.value = null
})

watch(uploadBase, () => {
  if (uploadOpen.value && !prefix.value) {
    uploadFiles.value = []
    uploadName.value = ''
    uploadError.value = ''
  }
})

function goTo(next: string) {
  if (next === prefix.value) return
  prefix.value = next
  search.value = ''
  details.value = null
  focusResults = true
  resetAndLoad(false)
}

function enterFolder(folder: { prefix: string; name: string }) {
  goTo(folder.prefix)
}

function goUp() {
  if (!canGoUp.value) return
  const parent = parentPrefix(prefix.value.slice(0, -1))
  goTo(parent.length >= props.rootPrefix.length ? parent : props.rootPrefix)
}

function choose(asset: MediaAsset) {
  emit('select', asset.path)
  details.value = null
}

function cardClick(asset: MediaAsset) {
  if (isPick.value) choose(asset)
  else details.value = asset
}

function copyPath(asset: MediaAsset) {
  void copyText(asset.path)
    .then(() => store.notify('Ruta copiada.', 'info'))
    .catch(() => store.notify('No se pudo copiar la ruta.', 'error'))
}

function openUpload() {
  uploadBase.value = prefix.value.startsWith('files/') ? 'files/' : 'images/'
  uploadFiles.value = []
  uploadName.value = ''
  uploadFolder.value = ''
  uploadError.value = ''
  uploadProgress.value = ''
  uploadOpen.value = true
}

function closeUpload() {
  if (uploadBusy.value) return
  uploadOpen.value = false
  uploadFiles.value = []
  uploadError.value = ''
  uploadProgress.value = ''
}

function setUploadFiles(files: File[]) {
  const previousName = uploadFiles.value.length === 1 ? baseNameOf(uploadFiles.value[0]!.name) : ''
  uploadFiles.value = files
  uploadError.value = ''
  if (files.length === 1 && (!uploadName.value || uploadName.value === previousName)) {
    uploadName.value = baseNameOf(files[0]!.name)
  } else if (files.length !== 1) {
    uploadName.value = ''
  }
}

function pickUpload(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  setUploadFiles(files)
}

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

function showUploadError(message: string) {
  uploadError.value = message
  void nextTick(() => {
    if (/nombre/i.test(message)) uploadNameInput.value?.focus()
    else uploadFileInput.value?.focus()
  })
}

async function submitUpload() {
  const files = uploadFiles.value
  if (!files.length || uploadBusy.value) return
  const tooBig = files.find((file) => !file.size || file.size > 10 * 1024 * 1024)
  if (tooBig) {
    showUploadError(files.length === 1 ? 'El archivo debe pesar entre 1 byte y 10 MB.' : `El archivo ${tooBig.name} supera los 10 MB o está vacío.`)
    return
  }
  const targetPrefix = uploadTargetPrefix.value
  let names: string[]
  if (files.length === 1) {
    const name = sanitizeStorageName(uploadName.value || files[0]!.name)
    if (!name) {
      showUploadError('Usa solo letras, números, guiones y guiones bajos.')
      return
    }
    names = [name]
  } else {
    const used = new Set<string>()
    names = files.map((file, index) => {
      const base = sanitizeStorageName(baseNameOf(file.name)) || `archivo-${index + 1}`
      let candidate = base
      let sequence = 2
      while (used.has(candidate)) candidate = `${base}-${sequence++}`
      used.add(candidate)
      return candidate
    })
  }
  uploadBusy.value = true
  uploadError.value = ''
  const uploaded: string[] = []
  const failures: string[] = []
  try {
    for (const [index, file] of files.entries()) {
      uploadProgress.value = files.length > 1 ? `Subiendo ${index + 1} de ${files.length}…` : ''
      try {
        uploaded.push(await uploadStorage(file, { prefix: targetPrefix, name: names[index]! }))
      } catch (cause) {
        failures.push(`${file.name}: ${cause instanceof Error ? cause.message : 'no se pudo subir'}`)
      }
    }
    if (uploaded.length) {
      store.notify(uploaded.length === 1 ? `Archivo subido: ${mediaName(uploaded[0]!)}.` : `${uploaded.length} archivos subidos.`)
      if (targetPrefix !== prefix.value) {
        prefix.value = targetPrefix
        search.value = ''
      }
      focusResults = true
      resetAndLoad(false)
    }
    if (failures.length) {
      uploadFiles.value = files.filter((file) => failures.some((failure) => failure.startsWith(`${file.name}:`)))
      showUploadError(failures.slice(0, 3).join(' · '))
    } else {
      uploadOpen.value = false
      uploadFiles.value = []
    }
  } finally {
    uploadBusy.value = false
    uploadProgress.value = ''
  }
}

function openUsage(event: MouseEvent, module: ModuleKey, id: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  details.value = null
  emit('navigate', module, id)
}

function startRename(asset: MediaAsset) {
  details.value = null
  renameSource.value = asset
  renameName.value = baseNameOf(asset.path)
  renameError.value = ''
  renameOpen.value = true
}

function closeRename() {
  if (renameBusy.value) return
  renameOpen.value = false
  renameSource.value = null
  renameError.value = ''
}

async function submitRename() {
  const source = renameSource.value
  if (!source || renameBusy.value) return
  const name = sanitizeStorageName(renameName.value)
  if (!name) {
    renameError.value = 'Usa solo letras, números, guiones y guiones bajos.'
    void nextTick(() => renameNameInput.value?.focus())
    return
  }
  const target = `${parentPrefix(source.path)}${name}.${extensionOf(source.path)}`
  if (target === source.path) {
    closeRename()
    return
  }
  renameBusy.value = true
  renameError.value = ''
  try {
    const result = await renameStorage(source.path, target)
    store.notify(result.retainedOriginal
      ? result.referencesUpdated
        ? `Archivo renombrado. Actualizamos ${result.referencesUpdated} ${result.referencesUpdated === 1 ? 'uso' : 'usos'}; la ruta anterior se conserva hasta que la borres tras desplegar.`
        : 'Archivo renombrado. La ruta anterior se conserva por seguridad; bórrala tras desplegar.'
      : 'Archivo renombrado.')
    renameOpen.value = false
    renameSource.value = null
    focusResults = true
    resetAndLoad(false)
  } catch (cause) {
    renameError.value = cause instanceof Error ? cause.message : 'No se pudo renombrar el archivo.'
    void nextTick(() => renameNameInput.value?.focus())
  } finally {
    renameBusy.value = false
  }
}

function startReplace(asset: MediaAsset) {
  details.value = null
  replaceSource.value = asset
  replaceFile.value = null
  releaseReplacePreview()
  replaceError.value = ''
  replaceOpen.value = true
}

function closeReplace() {
  if (replaceBusy.value) return
  replaceOpen.value = false
  replaceSource.value = null
  replaceFile.value = null
  replaceError.value = ''
  releaseReplacePreview()
}

function releaseReplacePreview() {
  if (replacePreview.value) URL.revokeObjectURL(replacePreview.value)
  replacePreview.value = ''
}

function pickReplace(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0] ?? null
  input.value = ''
  replaceFile.value = file
  replaceError.value = ''
  releaseReplacePreview()
  if (file && isImageAsset(file.name)) replacePreview.value = URL.createObjectURL(file)
}

async function submitReplace() {
  const source = replaceSource.value
  const file = replaceFile.value
  if (!source || !file || replaceBusy.value) return
  if (!file.size || file.size > 10 * 1024 * 1024) {
    replaceError.value = 'El archivo supera los 10 MB.'
    void nextTick(() => replaceFileInput.value?.focus())
    return
  }
  replaceBusy.value = true
  replaceError.value = ''
  try {
    const result = await replaceStorage(source.path, file)
    store.notify(result.retainedOriginal
      ? result.referencesUpdated
        ? `Archivo reemplazado. Actualizamos ${result.referencesUpdated} ${result.referencesUpdated === 1 ? 'uso' : 'usos'}; la ruta anterior se conserva hasta que la borres tras desplegar.`
        : 'Archivo reemplazado. La ruta anterior se conserva por seguridad; bórrala tras desplegar.'
      : 'Archivo reemplazado.')
    if (props.currentPath === source.path) emit('select', result.path)
    replaceOpen.value = false
    replaceSource.value = null
    replaceFile.value = null
    releaseReplacePreview()
    focusResults = true
    resetAndLoad(false)
  } catch (cause) {
    replaceError.value = cause instanceof Error ? cause.message : 'No se pudo reemplazar el archivo.'
    void nextTick(() => replaceFileInput.value?.focus())
  } finally {
    replaceBusy.value = false
  }
}

function startDelete(asset: MediaAsset) {
  details.value = null
  removeSource.value = asset
  removeError.value = ''
  removeOpen.value = true
}

function closeDelete() {
  if (removeBusy.value) return
  removeOpen.value = false
  removeSource.value = null
  removeError.value = ''
}

function referenceLabel(reference: string): string {
  const [collection, id] = reference.split('/')
  if (!collection || !id) return reference
  const rows = store.records[collection as keyof typeof store.records]
  const row = rows?.find((item) => item.id === id)
  if (!row) return id
  try {
    return recordSummary(collection as Parameters<typeof recordSummary>[0], row).label
  } catch {
    return id
  }
}

async function submitDelete() {
  const source = removeSource.value
  if (!source || removeBusy.value) return
  removeBusy.value = true
  removeError.value = ''
  try {
    const result = await deleteMedia(source.path)
    store.notify(result.trashKey
      ? 'Archivo movido a la papelera. Se eliminará definitivamente en 30 días.'
      : 'Archivo eliminado.')
    if (result.trashKey) emit('trashed')
    removeOpen.value = false
    removeSource.value = null
    focusResults = true
    resetAndLoad(false)
  } catch (cause) {
    if (cause instanceof MediaApiError && cause.references.length) {
      const labels = [...new Set(cause.references.map(referenceLabel))]
      removeError.value = `No se puede eliminar: está en uso en ${labels.length} ${labels.length === 1 ? 'contenido' : 'contenidos'} (${labels.join(', ')}).`
    } else {
      removeError.value = cause instanceof Error ? cause.message : 'No se pudo eliminar el archivo.'
    }
  } finally {
    removeBusy.value = false
  }
}

function typeLabel(asset: MediaAsset): string {
  return extensionOf(asset.path).toUpperCase() || asset.type || 'ARCHIVO'
}

onBeforeUnmount(() => {
  mounted = false
  requestId++
  if (replacePreview.value) URL.revokeObjectURL(replacePreview.value)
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
    <AdminDialog
      :open="Boolean(details)"
      :title="details ? mediaName(details.path) : 'Archivo'"
      size="lg"
      @close="details = null"
    >
      <template v-if="details">
        <div class="flex min-h-48 items-center justify-center border border-line bg-page/50 p-3">
          <img
            v-if="isImageAsset(details.path)"
            :src="mediaUrl(details.path)"
            :alt="`Vista previa de ${mediaName(details.path)}`"
            class="max-h-[42dvh] max-w-full object-contain"
          />
          <UiIcon v-else name="file" :size="42" class="text-muted" />
        </div>
        <dl class="mt-3 grid gap-2 text-[12px] sm:grid-cols-2">
          <div class="border border-line bg-panel/15 p-2.5">
            <dt class="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">Ruta</dt>
            <dd class="mt-1 flex items-start gap-1.5">
              <span class="min-w-0 break-all font-mono text-[12px] text-ink">{{ details.path }}</span>
              <button type="button" class="admin-icon-btn h-7 w-7 shrink-0" aria-label="Copiar ruta" title="Copiar ruta" @click="copyPath(details)">
                <UiIcon name="copy" :size="12" />
              </button>
            </dd>
          </div>
          <div class="border border-line bg-panel/15 p-2.5">
            <dt class="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">Tipo</dt>
            <dd class="mt-1 text-[12px] text-ink">{{ typeLabel(details) }}</dd>
          </div>
          <div class="border border-line bg-panel/15 p-2.5">
            <dt class="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">Tamaño</dt>
            <dd class="mt-1 text-[12px] text-ink">{{ formatBytes(details.size) }}</dd>
          </div>
          <div class="border border-line bg-panel/15 p-2.5">
            <dt class="font-mono text-[12px] uppercase tracking-[0.1em] text-muted">Subido</dt>
            <dd class="mt-1 text-[12px] text-ink">{{ formatDateTime(details.uploaded) }}</dd>
          </div>
        </dl>
        <div class="mt-3 border border-line bg-panel/15 p-3">
          <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Usado en</p>
          <ul v-if="usageFor(details.path).length" class="mt-1.5 divide-y divide-line">
            <li v-for="usage in usageFor(details.path)" :key="`${usage.module}:${usage.id}`">
              <a
                :href="adminRecordHref(usage.module, usage.id)"
                class="flex min-h-10 items-center justify-between gap-3 py-2 text-[13px] text-ink hover:text-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soft"
                @click="openUsage($event, usage.module, usage.id)"
              >
                <span class="min-w-0 truncate">{{ usage.label }}</span>
                <span class="flex shrink-0 items-center gap-1.5 text-[12px] text-muted">{{ usage.detail }} <UiIcon name="arrow-right" :size="12" /></span>
              </a>
            </li>
          </ul>
          <p v-else class="mt-1.5 text-[12px] text-muted">Ningún contenido lo referencia.</p>
        </div>
        <p v-if="details.path === currentPath" class="mt-3 border border-soft/40 bg-soft/[0.05] px-3 py-2 text-[12px] text-muted">
          Seleccionado en este campo.
        </p>
      </template>
      <template #footer>
        <template v-if="details">
          <a
            :href="mediaUrl(details.path)"
            target="_blank"
            rel="noopener noreferrer"
            class="admin-btn admin-btn--ghost admin-btn--sm"
            :aria-label="`Abrir ${mediaName(details.path)} en una pestaña nueva`"
          ><UiIcon name="external-link" :size="12" /> Abrir</a>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="startRename(details)"><UiIcon name="pencil" :size="12" /> Renombrar</button>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="startReplace(details)"><UiIcon name="refresh-cw" :size="12" /> Reemplazar</button>
          <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" @click="startDelete(details)"><UiIcon name="trash" :size="12" /> Eliminar</button>
        </template>
      </template>
    </AdminDialog>

    <AdminDialog
      :open="uploadOpen"
      title="Subir archivo"
      :description="uploadDescription"
      size="md"
      :dismissible="!uploadBusy"
      @close="closeUpload"
    >
      <div class="space-y-3">
        <p v-if="uploadError" :id="uploadErrorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ uploadError }}</p>
        <label v-if="!prefix" class="block text-[12px] text-ink">
          Carpeta
          <select v-model="uploadBase" class="admin-control mt-1 w-full text-[12px]" :disabled="uploadBusy">
            <option value="images/">Imágenes</option>
            <option value="files/">Documentos</option>
          </select>
        </label>
        <label class="block text-[12px] text-ink">
          Archivos <span class="text-muted">(puedes elegir varios)</span>
          <input
            ref="uploadFileInput"
            type="file"
            multiple
            class="admin-control mt-1 w-full text-[12px]"
            :accept="uploadAccept"
            :disabled="uploadBusy"
            :aria-invalid="Boolean(uploadError)"
            :aria-describedby="uploadError ? uploadErrorId : undefined"
            autofocus
            @change="pickUpload"
          />
        </label>
        <div v-if="uploadFiles.length" class="border border-line bg-panel/15 px-3 py-2 text-[12px] text-muted">
          <p v-if="uploadFiles.length === 1">{{ uploadFiles[0]!.name }} · {{ formatBytes(uploadFiles[0]!.size) }}</p>
          <template v-else>
            <p class="text-ink">{{ uploadFiles.length }} archivos seleccionados. Se subirán con nombres derivados de cada archivo.</p>
            <ul class="mt-1 space-y-0.5">
              <li v-for="file in uploadFiles.slice(0, 4)" :key="file.name" class="truncate">{{ file.name }} · {{ formatBytes(file.size) }}</li>
              <li v-if="uploadFiles.length > 4">y {{ uploadFiles.length - 4 }} más…</li>
            </ul>
          </template>
        </div>
        <p v-else class="text-[12px] text-muted">{{ uploadHint }}</p>
        <label v-if="uploadFiles.length <= 1" class="block text-[12px] text-ink">
          Nombre sin extensión
          <input
            ref="uploadNameInput"
            v-model="uploadName"
            class="admin-control mt-1 w-full font-mono text-[12px]"
            placeholder="mi-archivo"
            :disabled="uploadBusy"
            :aria-invalid="Boolean(uploadError)"
            :aria-describedby="uploadError ? uploadErrorId : undefined"
          />
        </label>
        <label class="block text-[12px] text-ink">
          Subcarpeta <span class="text-muted">(opcional)</span>
          <input v-model="uploadFolder" class="admin-control mt-1 w-full font-mono text-[12px]" placeholder="marca/2026" :disabled="uploadBusy" />
        </label>
      </div>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="uploadBusy" @click="closeUpload">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="uploadBusy || !uploadFiles.length" @click="submitUpload">
          <Spinner v-if="uploadBusy" size="xs" tone="on-primary" />
          {{ uploadBusy ? (uploadProgress || 'Subiendo…') : uploadFiles.length > 1 ? 'Subir archivos' : 'Subir archivo' }}
        </button>
      </template>
    </AdminDialog>

    <AdminDialog
      :open="renameOpen"
      title="Renombrar archivo"
      size="md"
      :dismissible="!renameBusy"
      @close="closeRename"
    >
      <div class="space-y-3">
        <p v-if="renameError" :id="renameErrorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ renameError }}</p>
        <p class="break-all font-mono text-[12px] text-muted">{{ renameSource?.path }}</p>
        <label class="block text-[12px] text-ink">
          Nuevo nombre
          <span class="mt-1 flex items-center">
            <input
              ref="renameNameInput"
              v-model="renameName"
              class="admin-control min-w-0 flex-1 rounded-r-none font-mono text-[12px]"
              placeholder="mi-archivo"
              :disabled="renameBusy"
              :aria-invalid="Boolean(renameError)"
              :aria-describedby="renameError ? renameErrorId : undefined"
              autofocus
              @keydown.enter.prevent="submitRename"
            />
            <span class="border border-l-0 border-line bg-panel/30 px-2 py-2 font-mono text-[12px] text-muted">.{{ renameExtension }}</span>
          </span>
        </label>
        <p class="border border-line bg-panel/15 px-3 py-2 text-[12px] leading-relaxed text-muted">{{ previousVersionNotice }}</p>
      </div>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="renameBusy" @click="closeRename">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="renameBusy" @click="submitRename">
          {{ renameBusy ? 'Renombrando…' : 'Renombrar' }}
        </button>
      </template>
    </AdminDialog>

    <AdminDialog
      :open="replaceOpen"
      title="Reemplazar archivo"
      description="Se crea una versión nueva."
      size="md"
      :dismissible="!replaceBusy"
      @close="closeReplace"
    >
      <div class="space-y-3">
        <p v-if="replaceError" :id="replaceErrorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ replaceError }}</p>
        <div v-if="replaceSource" class="grid gap-2 sm:grid-cols-2">
          <div class="border border-line bg-panel/15 p-2">
            <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Actual</p>
            <div class="mt-2 flex h-32 items-center justify-center bg-page/50 p-2">
              <img v-if="isImageAsset(replaceSource.path)" :src="replaceCurrentSrc" :alt="`Vista previa actual de ${mediaName(replaceSource.path)}`" class="max-h-full max-w-full object-contain" />
              <UiIcon v-else name="file" :size="28" class="text-muted" />
            </div>
            <p class="mt-2 break-all font-mono text-[11px] text-muted">{{ mediaName(replaceSource.path) }}</p>
          </div>
          <div class="border border-line bg-panel/15 p-2">
            <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Nueva</p>
            <div class="mt-2 flex h-32 items-center justify-center bg-page/50 p-2">
              <img v-if="replacePreview" :src="replacePreview" alt="Vista previa de la nueva versión" class="max-h-full max-w-full object-contain" />
              <UiIcon v-else-if="replaceFile" name="file" :size="28" class="text-muted" />
              <span v-else class="text-[12px] text-muted">Sin archivo</span>
            </div>
            <p v-if="replaceFile" class="mt-2 break-all font-mono text-[11px] text-muted">{{ replaceFile.name }} · {{ formatBytes(replaceFile.size) }}</p>
          </div>
        </div>
        <label class="block text-[12px] text-ink">
          Archivo nuevo
          <input
            ref="replaceFileInput"
            type="file"
            class="admin-control mt-1 w-full text-[12px]"
            :accept="replaceAccept"
            :disabled="replaceBusy"
            :aria-invalid="Boolean(replaceError)"
            :aria-describedby="replaceError ? replaceErrorId : undefined"
            autofocus
            @change="pickReplace"
          />
        </label>
        <p class="border border-line bg-panel/15 px-3 py-2 text-[12px] leading-relaxed text-muted">{{ previousVersionNotice }}</p>
      </div>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="replaceBusy" @click="closeReplace">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="replaceBusy || !replaceFile" @click="submitReplace">
          {{ replaceBusy ? 'Reemplazando…' : 'Reemplazar archivo' }}
        </button>
      </template>
    </AdminDialog>

    <AdminDialog
      :open="removeOpen"
      title="Mover a la papelera"
      description="Se eliminará definitivamente en 30 días."
      size="sm"
      :dismissible="!removeBusy"
      @close="closeDelete"
    >
      <div class="space-y-3">
        <p v-if="removeError" :id="removeErrorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ removeError }}</p>
        <p class="break-all font-mono text-[12px] text-ink">{{ removeSource?.path }}</p>
        <div v-if="removeSource && usageFor(removeSource.path).length" class="border border-line bg-panel/15 p-3">
          <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Usado en</p>
          <ul class="mt-1.5 list-inside list-disc text-[12px] leading-relaxed text-ink">
            <li v-for="usage in usageFor(removeSource.path)" :key="`${usage.module}:${usage.id}`">{{ usage.label }} <span class="text-muted">({{ usage.detail }})</span></li>
          </ul>
        </div>
        <p class="text-[12px] leading-relaxed text-muted">
          Solo se puede mover si ningún contenido lo usa. Se conserva 30 días en la papelera antes de borrarse definitivamente.
          El sitio publicado puede necesitarlo hasta el próximo despliegue.
        </p>
      </div>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="removeBusy" @click="closeDelete">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="removeBusy" :aria-describedby="removeError ? removeErrorId : undefined" @click="submitDelete">
          {{ removeBusy ? 'Moviendo…' : 'Mover a la papelera' }}
        </button>
      </template>
    </AdminDialog>
  </template>
</template>

<style scoped>
@media (pointer: coarse) {
  .admin-btn--sm {
    min-height: 2.75rem;
  }

  .admin-icon-btn {
    min-width: 2.75rem;
    min-height: 2.75rem;
  }

  .crumb {
    min-height: 2.75rem;
  }
}
</style>
