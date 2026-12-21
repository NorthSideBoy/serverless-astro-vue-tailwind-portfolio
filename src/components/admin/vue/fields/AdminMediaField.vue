<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { copyText, mediaUrl } from '@/components/admin/lib/format'
import { useMediaPending } from '@/components/admin/lib/mediaPending'
import { uploadMedia, type MediaKind, type MediaScope } from '@/lib/admin/mediaApi'
import { formatBytes, storageInitialPrefix } from '@/lib/admin/storage'
import { imageFitClass, type ImageFit } from '@/data/imageFit'
import {
  IMAGE_ZOOM_DEFAULT,
  normalizeImageZoom,
  type ImageFocus,
} from '@/data/imageFocus'
import AdminField from './AdminField.vue'
import AdminMediaFramePreview from './AdminMediaFramePreview.vue'
import AdminStoragePicker from '../storage/AdminStoragePicker.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import { vAdminMenu } from '../adminMenu'

const MAX_FILE_BYTES = 10 * 1024 * 1024
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.avif', '.svg'] as const

const props = withDefaults(defineProps<{
  label: string
  modelValue: string
  kind?: MediaKind
  scope: MediaScope
  hint?: string
  error?: string
  required?: boolean
  optional?: boolean
  previewRatio?: string
  previewFit?: ImageFit
  previewBadge?: string
  focus?: ImageFocus
  zoom?: number
  editableFrame?: boolean
  monochrome?: boolean
  intrinsicWidth?: number | null
  intrinsicHeight?: number | null
  recommendedWidth?: number
  compareRatio?: number
  frameMaxWidth?: string
}>(), {
  kind: 'image',
  hint: '',
  error: '',
  required: false,
  optional: false,
  previewRatio: '',
  previewFit: 'cover',
  previewBadge: '',
  focus: undefined,
  zoom: undefined,
  editableFrame: false,
  monochrome: false,
  intrinsicWidth: undefined,
  intrinsicHeight: undefined,
  recommendedWidth: 0,
  compareRatio: undefined,
  frameMaxWidth: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'update:focus': [value: ImageFocus]
  'update:zoom': [value: number]
  uploaded: [size: { width: number; height: number }]
}>()
const selected = shallowRef<File | null>(null)
const localPreview = shallowRef('')
const naturalRatio = shallowRef('')
const naturalSize = shallowRef<{ width: number; height: number } | null>(null)
const resolvedPreviewRatio = computed(() => (
  props.previewRatio === 'natural' ? naturalRatio.value : props.previewRatio
))
const framedPreview = computed(() => Boolean(props.previewRatio))
const busy = shallowRef(false)
const uploadProgress = shallowRef<number | null>(null)
const uploadError = shallowRef('')
const storageOpen = shallowRef(false)
const dragActive = shallowRef(false)
const pathCopied = shallowRef(false)
const actionsMenu = ref<HTMLDetailsElement | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | undefined
const inputId = useId()
const input = useTemplateRef<HTMLInputElement>('fileInput')
const pending = useMediaPending()
const pendingId = Symbol('media-field')
const src = computed(() => mediaUrl(props.modelValue))
const isImage = computed(() => props.kind !== 'file')
const initialPrefix = computed(() => storageInitialPrefix(props.kind, props.scope))
const accept = computed(() => props.kind === 'svg' ? '.svg,image/svg+xml'
  : props.kind === 'file' ? '.pdf,application/pdf'
    : `.png,.jpg,.jpeg,.webp,.avif,image/png,image/jpeg,image/webp,image/avif${props.scope === 'reviews' ? '' : ',.svg,image/svg+xml'}`)
const zoomValue = computed(() => normalizeImageZoom(props.zoom))
const mediaNoun = computed(() => props.kind === 'svg' ? 'icono' : props.kind === 'file' ? 'archivo' : 'imagen')
const changeTitle = computed(() => {
  const action = props.modelValue ? 'Cambiar' : 'Subir'
  return `${action} ${mediaNoun.value}`
})
const removeTitle = computed(() => `Quitar ${mediaNoun.value}`)
const effectiveSize = computed(() => {
  if (naturalSize.value) return naturalSize.value
  if (props.intrinsicWidth && props.intrinsicHeight && props.intrinsicWidth > 0 && props.intrinsicHeight > 0) {
    return { width: props.intrinsicWidth, height: props.intrinsicHeight }
  }
  return null
})
const frameAspect = computed(() => {
  if (!framedPreview.value || resolvedPreviewRatio.value === 'natural') return null
  const match = /^\s*([\d.]+)\s*\/\s*([\d.]+)\s*$/.exec(resolvedPreviewRatio.value)
  if (!match) return null
  const width = Number(match[1])
  const height = Number(match[2])
  return width > 0 && height > 0 ? width / height : null
})
const advisories = computed<{ text: string; detail: string }[]>(() => {
  if (!isImage.value || props.monochrome) return []
  const notes: { text: string; detail: string }[] = []
  const size = effectiveSize.value
  if (props.recommendedWidth > 0 && size) {
    const usedWidth = frameAspect.value
      ? Math.min(size.width, size.height * frameAspect.value)
      : size.width
    const visibleWidth = usedWidth / zoomValue.value
    if (visibleWidth < props.recommendedWidth) {
      const available = Math.round(visibleWidth)
      notes.push({
        text: `Resolución baja · ${available} / ${props.recommendedWidth} px`,
        detail: `Se recomienda al menos ${props.recommendedWidth} px de ancho para este marco. La imagen aporta ${available} px.`,
      })
    }
  }
  if (props.compareRatio && props.compareRatio > 0 && size && size.width > 0 && size.height > 0) {
    const ownRatio = size.width / size.height
    if (Math.abs(ownRatio - props.compareRatio) / props.compareRatio > 0.01) {
      notes.push({
        text: 'Proporción distinta a la principal',
        detail: 'El mismo encuadre puede verse diferente entre variantes.',
      })
    }
  }
  return notes
})
const anyAdvisory = computed(() => advisories.value.length > 0)
let controller: AbortController | null = null
let mounted = true
let revision = 0
let uploadCancelled = false

function clearSelection() {
  selected.value = null
  releasePreview()
  pending.set(pendingId, false)
  uploadProgress.value = null
}

function releasePreview() {
  if (localPreview.value) URL.revokeObjectURL(localPreview.value)
  localPreview.value = ''
}

function fileMatchesAccept(file: File): boolean {
  const name = file.name.toLowerCase()
  const type = file.type.toLowerCase()
  if (props.kind === 'svg') {
    return type === 'image/svg+xml' || name.endsWith('.svg')
  }
  if (props.kind === 'file') {
    return type === 'application/pdf' || name.endsWith('.pdf')
  }
  if (!type.startsWith('image/') && !IMAGE_EXTENSIONS.some((extension) => name.endsWith(extension))) {
    return false
  }
  if (props.scope === 'reviews' && (type === 'image/svg+xml' || name.endsWith('.svg'))) {
    return false
  }
  return true
}

function selectionError(file: File): string {
  if (!file.size || file.size > MAX_FILE_BYTES) {
    return 'El archivo debe pesar entre 1 byte y 10 MB.'
  }
  if (!fileMatchesAccept(file)) {
    if (props.kind === 'svg') return 'Selecciona un archivo SVG.'
    if (props.kind === 'file') return 'Selecciona un documento PDF.'
    return 'Selecciona una imagen PNG, JPEG, WebP, AVIF o SVG compatible.'
  }
  return ''
}

function selectFile(file: File) {
  if (busy.value) return
  clearSelection()
  uploadError.value = ''
  const problem = selectionError(file)
  if (problem) {
    uploadError.value = problem
    return
  }
  selected.value = file
  pending.set(pendingId, true)
  if (isImage.value) localPreview.value = URL.createObjectURL(file)
}

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (file) selectFile(file)
}

function onDragOver(event: DragEvent) {
  if (busy.value) return
  if (!Array.from(event.dataTransfer?.types ?? []).includes('Files')) return
  event.preventDefault()
  dragActive.value = true
}

function onDragLeave(event: DragEvent) {
  const next = event.relatedTarget as Node | null
  if (!next || !(event.currentTarget as HTMLElement | null)?.contains(next)) dragActive.value = false
}

function onDrop(event: DragEvent) {
  dragActive.value = false
  if (busy.value) return
  const files = Array.from(event.dataTransfer?.files ?? [])
  if (!files.length) return
  if (files.length > 1) {
    uploadError.value = 'Selecciona un archivo por campo.'
    return
  }
  selectFile(files[0]!)
}

async function measureImageFile(file: File): Promise<{ width: number; height: number } | null> {
  if (typeof createImageBitmap === 'function') {
    try {
      const image = await createImageBitmap(file)
      const dimensions = { width: image.width, height: image.height }
      image.close()
      if (dimensions.width > 0 && dimensions.height > 0) return dimensions
    } catch {
      // Some formats (notably SVG) do not decode through createImageBitmap.
    }
  }
  if (typeof Image === 'undefined') return null
  const url = URL.createObjectURL(file)
  try {
    return await new Promise((resolve) => {
      const image = new Image()
      image.onload = () => {
        resolve(image.naturalWidth > 0 && image.naturalHeight > 0
          ? { width: image.naturalWidth, height: image.naturalHeight }
          : null)
      }
      image.onerror = () => resolve(null)
      image.src = url
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

function resetFraming() {
  emit('update:focus', { x: 50, y: 50 })
  emit('update:zoom', IMAGE_ZOOM_DEFAULT)
}

async function upload() {
  if (!selected.value || busy.value) return
  const file = selected.value
  busy.value = true
  uploadCancelled = false
  uploadError.value = ''
  uploadProgress.value = 0
  controller = new AbortController()
  const currentRevision = revision
  try {
    const dimensions = props.kind === 'image' ? await measureImageFile(file) : null
    if (uploadCancelled || !mounted || currentRevision !== revision) return
    const path = await uploadMedia(file, props.scope, controller.signal, (fraction) => {
      if (mounted && currentRevision === revision) uploadProgress.value = fraction
    })
    if (!mounted || currentRevision !== revision || uploadCancelled) return
    emit('update:modelValue', path)
    if (dimensions) emit('uploaded', dimensions)
    if (props.editableFrame) resetFraming()
    clearSelection()
  } catch (cause) {
    if (uploadCancelled || !mounted || currentRevision !== revision) return
    uploadError.value = cause instanceof Error ? cause.message : 'No se pudo subir el archivo.'
  } finally {
    if (mounted) {
      busy.value = false
      uploadProgress.value = null
    }
    controller = null
  }
}

function cancelUpload() {
  if (!busy.value) return
  uploadCancelled = true
  controller?.abort()
  busy.value = false
  uploadProgress.value = null
}

function selectFromStorage(path: string) {
  if (busy.value) return
  clearSelection()
  emit('update:modelValue', path)
  if (props.editableFrame) resetFraming()
  if (!isImage.value) return
  const image = new Image()
  image.onload = () => {
    if (mounted && props.modelValue === path) {
      emit('uploaded', { width: image.naturalWidth, height: image.naturalHeight })
    }
  }
  image.src = mediaUrl(path)
}

function uploadFromStorage() {
  if (busy.value) return
  storageOpen.value = false
  void nextTick(() => input.value?.click())
}

function removeReference() {
  closeActionsMenu()
  clearSelection()
  emit('update:modelValue', '')
  if (props.editableFrame) resetFraming()
}

function closeActionsMenu(returnFocus = false) {
  const menu = actionsMenu.value
  if (!menu?.open) return
  menu.open = false
  if (returnFocus) menu.querySelector<HTMLElement>('summary')?.focus()
}

function onActionsEscape() {
  closeActionsMenu(true)
}

function onActionsFocusOut(event: FocusEvent) {
  const next = event.relatedTarget as Node | null
  if (actionsMenu.value && next && actionsMenu.value.contains(next)) return
  closeActionsMenu()
}

async function copyPath() {
  try {
    await copyText(props.modelValue)
    pathCopied.value = true
    if (copyTimer) clearTimeout(copyTimer)
    copyTimer = setTimeout(() => { pathCopied.value = false }, 1500)
  } catch {
    pathCopied.value = false
  }
}

function applyImageDimensions(size: { width: number; height: number }) {
  naturalRatio.value = `${size.width} / ${size.height}`
  naturalSize.value = { width: size.width, height: size.height }
}

function applyImageSize(image: HTMLImageElement | null) {
  if (!image?.naturalWidth || !image.naturalHeight) return
  applyImageDimensions({ width: image.naturalWidth, height: image.naturalHeight })
}

function onPreviewLoad(event: Event) {
  applyImageSize(event.target as HTMLImageElement | null)
}

watch(() => [props.modelValue, props.kind, props.scope] as const, () => {
  revision++
  controller?.abort()
  clearSelection()
  naturalRatio.value = ''
  naturalSize.value = null
})
watch(localPreview, () => {
  naturalRatio.value = ''
  naturalSize.value = null
})
onBeforeUnmount(() => {
  mounted = false
  revision++
  controller?.abort()
  if (copyTimer) clearTimeout(copyTimer)
  clearSelection()
})
</script>

<template>
  <AdminField group :label="label" :hint="hint" :error="error" :required="required" :optional="optional">
    <div
      class="admin-media-field"
      :class="{ 'admin-media-field--dragging': dragActive }"
      @dragenter="onDragOver"
      @dragover="onDragOver"
      @dragleave="onDragLeave"
      @drop.prevent="onDrop"
    >
      <div class="admin-media-toolbar">
        <button
          type="button"
          data-field-action
          class="admin-btn admin-btn--ghost admin-btn--sm"
          :disabled="busy"
          :title="changeTitle"
          @click="input?.click()"
        >
          <UiIcon name="upload" :size="12" /> {{ modelValue ? 'Cambiar' : 'Subir' }}
        </button>
        <input :id="inputId" ref="fileInput" type="file" class="hidden" :aria-label="label" :accept="accept" :disabled="busy" @change="pick" />
        <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" title="Abrir biblioteca" @click="storageOpen = true">
          <UiIcon name="folder" :size="12" /> Biblioteca
        </button>
        <details
          v-if="modelValue"
          ref="actionsMenu"
          v-admin-menu
          class="relative shrink-0"
          @keydown.esc.prevent="onActionsEscape"
          @focusout="onActionsFocusOut"
        >
          <summary class="admin-icon-btn list-none" aria-label="Más acciones" title="Más acciones">
            <UiIcon name="ellipsis" :size="14" />
          </summary>
          <div class="admin-document-menu z-30">
            <button type="button" @click.stop="copyPath">
              <UiIcon name="copy" :size="13" /> {{ pathCopied ? 'Ruta copiada' : 'Copiar ruta' }}
            </button>
            <button type="button" class="text-danger" @click.stop="removeReference">
              <UiIcon name="trash" :size="13" /> {{ removeTitle }}
            </button>
          </div>
        </details>
      </div>
      <p v-if="dragActive" class="admin-media-drop" role="status">Suelta para preparar</p>
      <div v-if="selected" class="admin-subpanel mt-2 p-2" :style="frameMaxWidth ? { maxWidth: frameMaxWidth } : undefined">
        <p class="break-all text-[12px] text-ink">{{ selected.name }} · {{ formatBytes(selected.size) }}</p>
        <div
          v-if="localPreview"
          class="admin-media-preview mt-2"
          :class="{ 'admin-media-preview--framed': framedPreview }"
          :style="resolvedPreviewRatio ? { aspectRatio: resolvedPreviewRatio } : undefined"
        >
          <img
            :src="localPreview"
            :alt="`Vista previa de ${selected.name}`"
            :class="framedPreview
              ? (resolvedPreviewRatio ? ['h-full w-full', imageFitClass(previewFit)] : 'h-auto w-full')
              : 'max-h-44 max-w-full object-contain'"
            @load="onPreviewLoad"
          />
          <span v-if="framedPreview && previewBadge" class="admin-media-preview__badge">{{ previewBadge }}</span>
        </div>
        <div v-if="busy" class="admin-upload-progress mt-2">
          <div class="flex items-center justify-between gap-2 text-[12px] text-muted">
            <span role="progressbar" :aria-valuemin="0" :aria-valuemax="100" :aria-valuenow="Math.round((uploadProgress ?? 0) * 100)" aria-label="Progreso de subida">{{ Math.round((uploadProgress ?? 0) * 100) }} %</span>
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="cancelUpload">Cancelar subida</button>
          </div>
          <div class="admin-upload-progress__track" aria-hidden="true">
            <span class="admin-upload-progress__bar" :style="{ width: `${Math.round((uploadProgress ?? 0) * 100)}%` }" />
          </div>
        </div>
        <div class="mt-2 flex flex-wrap items-center gap-2">
          <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy" :aria-busy="busy" @click="upload"><Spinner v-if="busy" size="xs" tone="on-primary" />{{ busy ? 'Subiendo…' : 'Subir y vincular' }}</button>
          <button v-if="!busy" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="clearSelection">Cancelar</button>
        </div>
      </div>
      <p v-if="uploadError" class="mt-2 text-[12px] text-danger" role="alert">{{ uploadError }}</p>
      <span v-if="busy" class="sr-only" role="status">Subiendo archivo…</span>
      <div v-if="modelValue" class="admin-subpanel mt-2 p-2" :style="frameMaxWidth ? { maxWidth: frameMaxWidth } : undefined">
        <template v-if="isImage">
          <AdminMediaFramePreview
            :src="src"
            :label="label"
            :input-id="inputId"
            :model-value="modelValue"
            :focus="focus"
            :zoom="zoom"
            :editable-frame="editableFrame"
            :framed-preview="framedPreview"
            :resolved-preview-ratio="resolvedPreviewRatio"
            :preview-fit="previewFit"
            :preview-badge="previewBadge"
            :monochrome="monochrome"
            :advisories="advisories"
            @update:focus="$emit('update:focus', $event)"
            @update:zoom="$emit('update:zoom', $event)"
            @reset="resetFraming"
            @loaded="applyImageDimensions"
          />
          <span data-media-path class="sr-only">{{ modelValue }}</span>
        </template>
        <div v-else class="flex flex-wrap items-center gap-2 text-[12px]">
          <UiIcon name="file" :size="14" class="text-muted" />
          <span data-media-path class="break-all font-mono text-[12px] text-muted">{{ modelValue }}</span>
          <a :href="src" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-soft underline decoration-soft/40 underline-offset-4">
            <UiIcon name="external-link" :size="12" /> Abrir archivo<span class="sr-only"> en una pestaña nueva</span>
          </a>
        </div>
      </div>
    </div>
    <AdminStoragePicker
      :open="storageOpen"
      :kind="kind"
      :current-path="modelValue"
      :allow-svg="scope !== 'reviews'"
      :initial-prefix="initialPrefix"
      @select="selectFromStorage"
      @upload="uploadFromStorage"
      @close="storageOpen = false"
    />
  </AdminField>
</template>

<style scoped>
.admin-media-field {
  min-width: 0;
  max-width: 100%;
  border-radius: 0.5rem;
  transition: background-color 140ms ease, outline-color 140ms ease;
}

.admin-media-field .admin-subpanel {
  min-width: 0;
  max-width: 100%;
}

.admin-media-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem;
}

.admin-media-field--dragging {
  outline: 1px dashed var(--c-soft);
  outline-offset: 4px;
  background-color: color-mix(in srgb, var(--c-soft) 4%, transparent);
}

.admin-media-drop {
  margin-top: 0.5rem;
  padding: 0.4rem 0.6rem;
  border: 1px dashed color-mix(in srgb, var(--c-soft) 55%, transparent);
  background-color: color-mix(in srgb, var(--c-soft) 6%, transparent);
  color: var(--c-soft);
  font-size: 12px;
  line-height: 1.4;
}

.admin-upload-progress__track {
  height: 4px;
  margin-top: 0.35rem;
  overflow: hidden;
  border-radius: 9999px;
  background-color: var(--c-line);
}

.admin-upload-progress__bar {
  display: block;
  height: 100%;
  background-color: var(--c-soft);
  transition: width 120ms linear;
}

@media (prefers-reduced-motion: reduce) {
  .admin-media-field,
  .admin-upload-progress__bar {
    transition: none;
  }
}
</style>
