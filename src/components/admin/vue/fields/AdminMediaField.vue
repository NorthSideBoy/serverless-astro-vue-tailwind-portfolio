<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { copyText, mediaUrl } from '@/components/admin/lib/format'
import { useMediaPending } from '@/components/admin/lib/mediaPending'
import { uploadMedia, type MediaKind, type MediaScope } from '@/lib/admin/mediaApi'
import { formatBytes, storageInitialPrefix } from '@/lib/admin/storage'
import { imageFitClass, type ImageFit } from '@/data/imageFit'
import {
  IMAGE_FOCUS_MAX,
  IMAGE_FOCUS_MIN,
  IMAGE_ZOOM_DEFAULT,
  IMAGE_ZOOM_MAX,
  IMAGE_ZOOM_MIN,
  IMAGE_ZOOM_STEP,
  clampFocusCoordinate,
  clampImageZoom,
  imageFocusStyle,
  normalizeImageFocus,
  normalizeImageZoom,
  type ImageFocus,
} from '@/data/imageFocus'
import AdminField from './AdminField.vue'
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
const failed = shallowRef(false)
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
const fineOpen = shallowRef(false)
const pathCopied = shallowRef(false)
const actionsMenu = ref<HTMLDetailsElement | null>(null)
let copyTimer: ReturnType<typeof setTimeout> | undefined
const focusHintId = useId()
const inputId = useId()
const input = useTemplateRef<HTMLInputElement>('fileInput')
const frameViewport = useTemplateRef<HTMLElement>('frameViewport')
const pending = useMediaPending()
const pendingId = Symbol('media-field')
const src = computed(() => mediaUrl(props.modelValue))
const isImage = computed(() => props.kind !== 'file')
const initialPrefix = computed(() => storageInitialPrefix(props.kind, props.scope))
const accept = computed(() => props.kind === 'svg' ? '.svg,image/svg+xml'
  : props.kind === 'file' ? '.pdf,application/pdf'
    : `.png,.jpg,.jpeg,.webp,.avif,image/png,image/jpeg,image/webp,image/avif${props.scope === 'reviews' ? '' : ',.svg,image/svg+xml'}`)
const focusValue = computed(() => normalizeImageFocus(props.focus))
const zoomValue = computed(() => normalizeImageZoom(props.zoom))
const frameStyle = computed(() => imageFocusStyle(focusValue.value, zoomValue.value))
const hasCustomFraming = computed(() =>
  focusValue.value.x !== 50
  || focusValue.value.y !== 50
  || zoomValue.value !== IMAGE_ZOOM_DEFAULT,
)
const zoomText = computed(() => `${zoomValue.value.toFixed(2).replace(/\.?0+$/, '')}×`)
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
let dragPointerId: number | null = null
let dragStart: { x: number; y: number } | null = null
const dragging = shallowRef(false)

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
  failed.value = false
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
  failed.value = false
}

function closeActionsMenu() {
  if (actionsMenu.value) actionsMenu.value.open = false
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

function applyImageSize(image: HTMLImageElement | null) {
  if (!image?.naturalWidth || !image.naturalHeight) return
  naturalRatio.value = `${image.naturalWidth} / ${image.naturalHeight}`
  naturalSize.value = { width: image.naturalWidth, height: image.naturalHeight }
}

function onPreviewLoad(event: Event) {
  applyImageSize(event.target as HTMLImageElement | null)
}

/** Cached images can finish before the template listener is attached. */
function measureRenderedPreview() {
  const image = frameViewport.value?.querySelector('img') as HTMLImageElement | null
  if (image?.complete) applyImageSize(image)
}

function updateFocus(next: ImageFocus) {
  const normalized = normalizeImageFocus(next)
  if (normalized.x === focusValue.value.x && normalized.y === focusValue.value.y) return
  emit('update:focus', normalized)
}

function updateZoom(value: number) {
  const next = clampImageZoom(value)
  if (next === zoomValue.value) return
  emit('update:zoom', next)
}

function updateFocusAxis(axis: 'x' | 'y', event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  updateFocus({ ...focusValue.value, [axis]: clampFocusCoordinate(value) })
}

function focusFromPointer(event: PointerEvent) {
  const element = frameViewport.value
  if (!element) return
  const rect = element.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  updateFocus({
    x: clampFocusCoordinate(((event.clientX - rect.left) / rect.width) * 100),
    y: clampFocusCoordinate(((event.clientY - rect.top) / rect.height) * 100),
  })
}

function onFramePointerDown(event: PointerEvent) {
  if (!props.editableFrame || !props.modelValue) return
  if (event.pointerType === 'mouse' && event.button !== 0) return
  if (props.previewFit === 'fill') return
  event.preventDefault()
  dragPointerId = event.pointerId
  dragStart = { x: event.clientX, y: event.clientY }
  dragging.value = false
  const element = event.currentTarget as HTMLElement
  element.setPointerCapture?.(event.pointerId)
  element.focus({ preventScroll: true })
}

function onFramePointerMove(event: PointerEvent) {
  if (dragPointerId === null || event.pointerId !== dragPointerId) return
  if (!dragging.value) {
    if (!dragStart) return
    const distance = Math.hypot(event.clientX - dragStart.x, event.clientY - dragStart.y)
    if (distance < 3) return
    dragging.value = true
  }
  focusFromPointer(event)
}

function onFramePointerEnd(event: PointerEvent) {
  if (dragPointerId === null || event.pointerId !== dragPointerId) return
  dragging.value = false
  dragPointerId = null
  dragStart = null
  const element = event.currentTarget as HTMLElement
  if (element.hasPointerCapture?.(event.pointerId)) element.releasePointerCapture(event.pointerId)
}

function onFrameKeydown(event: KeyboardEvent) {
  if (!props.editableFrame || props.previewFit === 'fill') return
  const step = event.shiftKey ? 10 : 1
  let x = focusValue.value.x
  let y = focusValue.value.y
  if (event.key === 'ArrowLeft') x -= step
  else if (event.key === 'ArrowRight') x += step
  else if (event.key === 'ArrowUp') y -= step
  else if (event.key === 'ArrowDown') y += step
  else if (event.key === 'Home') { x = 50; y = 50 }
  else return
  event.preventDefault()
  updateFocus({ x: clampFocusCoordinate(x), y: clampFocusCoordinate(y) })
}

watch(() => [props.modelValue, props.kind, props.scope] as const, () => {
  revision++
  controller?.abort()
  clearSelection()
  failed.value = false
  naturalRatio.value = ''
  naturalSize.value = null
  void nextTick(measureRenderedPreview)
})
watch(localPreview, () => {
  naturalRatio.value = ''
  naturalSize.value = null
})
onMounted(() => {
  void nextTick(measureRenderedPreview)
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
          @keydown.esc.prevent="closeActionsMenu"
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
          <div
            v-if="src && !failed"
            ref="frameViewport"
            class="admin-media-preview"
            :class="{
              'admin-media-preview--framed': framedPreview,
              'admin-media-preview--editable': editableFrame && framedPreview,
              'admin-media-preview--dragging': dragging,
            }"
            :style="resolvedPreviewRatio ? { aspectRatio: resolvedPreviewRatio } : undefined"
            :tabindex="editableFrame && framedPreview ? 0 : undefined"
            :role="editableFrame && framedPreview ? 'group' : undefined"
            :aria-label="editableFrame && framedPreview ? `Encuadre de ${label}. Arrastra el punto o usa las flechas para moverlo.` : undefined"
            :aria-describedby="editableFrame && framedPreview ? focusHintId : undefined"
            :title="editableFrame && framedPreview && previewFit !== 'fill' ? 'Arrastra el punto para mover el foco' : undefined"
            @pointerdown="onFramePointerDown"
            @pointermove="onFramePointerMove"
            @pointerup="onFramePointerEnd"
            @pointercancel="onFramePointerEnd"
            @keydown="onFrameKeydown"
          >
            <span
              v-if="monochrome"
              class="admin-media-mask"
              :style="{ maskImage: `url('${src}')`, WebkitMaskImage: `url('${src}')` }"
              aria-hidden="true"
            />
            <img
              v-else
              :src="src"
              alt=""
              :class="framedPreview
                ? (resolvedPreviewRatio ? ['h-full w-full', imageFitClass(previewFit)] : 'h-auto w-full')
                : 'max-h-44 max-w-full object-contain'"
              :style="framedPreview ? frameStyle : undefined"
              @load="onPreviewLoad"
              @error="failed = true"
            />
            <span
              v-if="editableFrame && framedPreview && !monochrome"
              class="admin-media-focus-marker"
              :style="{ left: `${focusValue.x}%`, top: `${focusValue.y}%` }"
              aria-hidden="true"
            />
            <span v-if="framedPreview && previewBadge" class="admin-media-preview__badge">{{ previewBadge }}</span>
          </div>
          <p v-else class="flex items-center gap-2 text-[12px] text-danger">
            <UiIcon name="circle-exclamation-point" :size="14" /> No se pudo cargar la imagen.
          </p>
          <template v-if="editableFrame && framedPreview && src && !failed">
            <p :id="focusHintId" class="sr-only">
              Arrastra sobre la vista previa para situar el punto de interés. Con el teclado, usa las flechas para moverlo; Mayús mueve diez veces más e Inicio lo centra.
            </p>
            <div class="admin-media-frame-tools">
              <button
                type="button"
                class="admin-btn admin-btn--quiet admin-btn--sm"
                :aria-expanded="fineOpen"
                @click="fineOpen = !fineOpen"
              >
                <UiIcon :name="fineOpen ? 'chevron-down' : 'chevron-right'" :size="12" /> Encuadre fino
              </button>
              <button
                v-if="hasCustomFraming"
                type="button"
                class="admin-btn admin-btn--quiet admin-btn--sm"
                title="Centrar encuadre"
                @click="resetFraming"
              >
                <UiIcon name="rotate-ccw" :size="12" /> Centrar
              </button>
            </div>
            <div v-if="fineOpen" class="admin-frame-controls">
              <div class="admin-frame-controls__row">
                <label class="admin-frame-controls__label" :for="`${inputId}-zoom`">Zoom</label>
                <input
                  :id="`${inputId}-zoom`"
                  class="admin-frame-range"
                  type="range"
                  :min="IMAGE_ZOOM_MIN"
                  :max="IMAGE_ZOOM_MAX"
                  :step="IMAGE_ZOOM_STEP"
                  :value="zoomValue"
                  :aria-valuetext="zoomText"
                  @input="updateZoom(Number(($event.target as HTMLInputElement).value))"
                />
                <output class="admin-frame-controls__value" :for="`${inputId}-zoom`">{{ zoomText }}</output>
              </div>
              <div class="admin-frame-controls__grid">
                <label class="admin-frame-controls__field">
                  <span class="admin-frame-controls__label">Horizontal</span>
                  <input
                    class="admin-frame-range"
                    type="range"
                    :min="IMAGE_FOCUS_MIN"
                    :max="IMAGE_FOCUS_MAX"
                    step="1"
                    :value="focusValue.x"
                    :disabled="previewFit === 'fill'"
                    aria-label="Posición horizontal del encuadre"
                    @input="updateFocusAxis('x', $event)"
                  />
                  <output class="admin-frame-controls__value">{{ focusValue.x }} %</output>
                </label>
                <label class="admin-frame-controls__field">
                  <span class="admin-frame-controls__label">Vertical</span>
                  <input
                    class="admin-frame-range"
                    type="range"
                    :min="IMAGE_FOCUS_MIN"
                    :max="IMAGE_FOCUS_MAX"
                    step="1"
                    :value="focusValue.y"
                    :disabled="previewFit === 'fill'"
                    aria-label="Posición vertical del encuadre"
                    @input="updateFocusAxis('y', $event)"
                  />
                  <output class="admin-frame-controls__value">{{ focusValue.y }} %</output>
                </label>
              </div>
              <p v-if="previewFit === 'fill'" class="text-[11px] leading-snug text-muted">Rellenar deforma la imagen; el foco no cambia el recorte.</p>
            </div>
          </template>
          <ul v-if="anyAdvisory" class="admin-media-advisories" role="note">
            <li v-for="note in advisories" :key="note.text" :title="note.detail">
              <UiIcon name="triangle-exclamation-point" :size="12" class="shrink-0" />
              <span>{{ note.text }}</span>
              <span class="sr-only">: {{ note.detail }}</span>
            </li>
          </ul>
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

.admin-media-frame-tools {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.35rem 0.6rem;
  margin-top: 0.5rem;
  border-top: 1px solid var(--c-line);
  padding-top: 0.45rem;
}

.admin-media-advisories {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  margin: 0.45rem 0 0;
  padding: 0;
  list-style: none;
}

.admin-media-advisories li {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
  align-items: center;
  gap: 0.3rem;
  border: 1px solid color-mix(in srgb, var(--c-soft) 30%, var(--c-line));
  padding: 0.1rem 0.35rem;
  color: var(--c-soft);
  font-size: 11px;
  line-height: 1.35;
}

.admin-media-advisories li > span:not(.sr-only) {
  min-width: 0;
  overflow-wrap: anywhere;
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

.admin-media-preview {
  position: relative;
  display: grid;
  place-items: center;
  min-width: 0;
  overflow: hidden;
}

.admin-media-preview--framed {
  width: 100%;
  max-width: 100%;
  border: 1px solid var(--c-line);
  background-color: var(--c-sunken);
}

.admin-media-preview--editable {
  cursor: crosshair;
  touch-action: none;
}

.admin-media-preview--editable:focus-visible {
  outline: 2px solid var(--c-soft);
  outline-offset: 2px;
}

.admin-media-preview--editable img {
  pointer-events: none;
  user-select: none;
}

.admin-media-preview--editable.admin-media-preview--dragging {
  cursor: grabbing;
}

.admin-media-focus-marker {
  position: absolute;
  z-index: 2;
  width: 1.5rem;
  height: 1.5rem;
  border: 1.5px solid var(--c-soft);
  border-radius: 9999px;
  /* A single crosshair: the ring itself plus four tick marks drawn with
     conic stops keeps the marker legible over both light and dark artwork. */
  background:
    linear-gradient(var(--c-soft), var(--c-soft)) center / 1px 100% no-repeat,
    linear-gradient(var(--c-soft), var(--c-soft)) center / 100% 1px no-repeat,
    color-mix(in srgb, var(--c-page) 35%, transparent);
  box-shadow: 0 0 0 1px color-mix(in srgb, var(--c-page) 75%, transparent);
  pointer-events: none;
  transform: translate(-50%, -50%);
}

.admin-media-mask {
  display: block;
  width: 100%;
  height: 100%;
  min-height: 4rem;
  background-color: var(--c-ink);
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center;
  mask-position: center;
  -webkit-mask-size: contain;
  mask-size: contain;
}

.admin-media-preview__badge {
  position: absolute;
  right: 0.45rem;
  bottom: 0.45rem;
  border: 1px solid var(--c-line);
  background-color: color-mix(in srgb, var(--c-page) 85%, transparent);
  padding: 0.15rem 0.35rem;
  color: var(--c-muted);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.2;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.admin-frame-controls {
  display: grid;
  gap: 0.55rem;
  max-width: 100%;
  margin-top: 0.65rem;
  border-top: 1px solid var(--c-line);
  padding-top: 0.65rem;
}

.admin-frame-controls__row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
}

.admin-frame-controls__grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 0.45rem;
}

.admin-frame-controls__field {
  display: grid;
  grid-template-columns: 5.25rem minmax(0, 1fr) 2.75rem;
  align-items: center;
  gap: 0.5rem;
}

.admin-frame-controls__label {
  color: var(--c-muted);
  font-size: 12px;
}

.admin-frame-controls__value {
  min-width: 2.6rem;
  color: var(--c-ink);
  font-family: var(--font-mono);
  font-size: 11px;
  text-align: right;
}

.admin-frame-range {
  width: 100%;
  min-width: 0;
  accent-color: var(--c-soft);
}

.admin-frame-range:disabled {
  opacity: 0.45;
  cursor: not-allowed;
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

@media (pointer: coarse) {
  .admin-btn--sm {
    min-height: 2.75rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-media-field,
  .admin-upload-progress__bar {
    transition: none;
  }
}
</style>
