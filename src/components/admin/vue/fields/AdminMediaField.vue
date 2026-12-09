<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, shallowRef, useId, useTemplateRef, watch } from 'vue'
import { mediaUrl } from '@/components/admin/lib/format'
import { useMediaPending } from '@/components/admin/lib/mediaPending'
import { uploadMedia, type MediaKind, type MediaScope } from '@/lib/admin/mediaApi'
import { formatBytes, storageInitialPrefix } from '@/lib/admin/storage'
import AdminField from './AdminField.vue'
import AdminStoragePicker from '../storage/AdminStoragePicker.vue'
import AdminSpinner from '../ui/AdminSpinner.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  label: string
  modelValue: string
  kind?: MediaKind
  scope: MediaScope
  hint?: string
  error?: string
  required?: boolean
  optional?: boolean
}>(), {
  kind: 'image',
  hint: '',
  error: '',
  required: false,
  optional: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  uploaded: [size: { width: number; height: number }]
}>()
const failed = shallowRef(false)
const selected = shallowRef<File | null>(null)
const localPreview = shallowRef('')
const busy = shallowRef(false)
const uploadError = shallowRef('')
const storageOpen = shallowRef(false)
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
let controller: AbortController | null = null
let mounted = true
let revision = 0

function clearSelection() {
  selected.value = null
  releasePreview()
  pending.set(pendingId, false)
}

function releasePreview() {
  if (localPreview.value) URL.revokeObjectURL(localPreview.value)
  localPreview.value = ''
}

function pick(event: Event) {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || busy.value) return
  clearSelection()
  uploadError.value = ''
  selected.value = file
  pending.set(pendingId, true)
  if (isImage.value) localPreview.value = URL.createObjectURL(file)
}

async function upload() {
  if (!selected.value || busy.value) return
  const file = selected.value
  if (file.size > 10 * 1024 * 1024 || !file.size) {
    uploadError.value = 'El archivo debe pesar entre 1 byte y 10 MB.'
    return
  }
  busy.value = true
  uploadError.value = ''
  controller = new AbortController()
  const currentRevision = revision
  try {
    let dimensions: { width: number; height: number } | null = null
    if (props.kind === 'image' && typeof createImageBitmap === 'function') {
      try {
        const image = await createImageBitmap(file)
        dimensions = { width: image.width, height: image.height }
        image.close()
      } catch {
        // SVG and a few browser-specific formats may not decode through
        // createImageBitmap; the Worker still verifies the bytes and MIME.
        dimensions = null
      }
    }
    const path = await uploadMedia(file, props.scope, controller.signal)
    if (!mounted || currentRevision !== revision) return
    emit('update:modelValue', path)
    if (dimensions) emit('uploaded', dimensions)
    clearSelection()
  } catch (cause) {
    if (mounted && currentRevision === revision) uploadError.value = cause instanceof Error ? cause.message : 'No se pudo subir el archivo.'
  } finally {
    if (mounted && currentRevision === revision) busy.value = false
    controller = null
  }
}

function selectFromStorage(path: string) {
  if (busy.value) return
  clearSelection()
  failed.value = false
  emit('update:modelValue', path)
  if (!isImage.value) return
  const image = new Image()
  image.onload = () => {
    if (mounted && props.modelValue === path) emit('uploaded', { width: image.naturalWidth, height: image.naturalHeight })
  }
  image.src = mediaUrl(path)
}

function uploadFromStorage() {
  if (busy.value) return
  storageOpen.value = false
  void nextTick(() => input.value?.click())
}

function removeReference() {
  clearSelection()
  emit('update:modelValue', '')
  failed.value = false
}

watch(() => [props.modelValue, props.kind, props.scope] as const, () => {
  revision++
  controller?.abort()
  clearSelection()
  failed.value = false
})
onBeforeUnmount(() => {
  mounted = false
  revision++
  controller?.abort()
  clearSelection()
})
</script>

<template>
  <AdminField group :label="label" :hint="hint || 'Sube o elige un archivo.'" :error="error" :required="required" :optional="optional">
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" @click="input?.click()">
        <UiIcon name="plus" :size="12" /> {{ modelValue ? 'Reemplazar' : 'Subir archivo' }}
      </button>
      <input :id="inputId" ref="fileInput" type="file" class="hidden" :aria-label="label" :accept="accept" :disabled="busy" @change="pick" />
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" @click="storageOpen = true">Elegir del almacenamiento</button>
      <button v-if="modelValue" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="removeReference">Desvincular</button>
    </div>
    <div v-if="selected" class="mt-2 border border-line bg-page/55 p-2">
      <p class="break-all text-[12px] text-ink">{{ selected.name }} · {{ formatBytes(selected.size) }}</p>
      <img v-if="localPreview" :src="localPreview" :alt="`Vista previa de ${selected.name}`" class="mt-2 max-h-44 max-w-full object-contain" />
      <div class="mt-2 flex flex-wrap items-center gap-2">
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy" @click="upload"><AdminSpinner v-if="busy" small on-primary />{{ busy ? 'Subiendo…' : 'Subir y vincular' }}</button>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="clearSelection">Cancelar</button>
      </div>
    </div>
    <p v-if="uploadError" class="mt-2 text-[12px] text-danger" role="alert">{{ uploadError }}</p>
    <p v-if="busy" class="mt-1 flex items-center gap-2 text-[12px] text-muted" role="status"><AdminSpinner small /> Subiendo…</p>
    <div v-if="modelValue" class="mt-2 border border-line bg-page/55 p-2">
      <template v-if="isImage">
        <img v-if="src && !failed" :src="src" alt="" class="max-h-44 w-auto max-w-full object-contain" @error="failed = true" />
        <p v-else class="flex items-center gap-2 text-[12px] text-danger">
          <UiIcon name="circle-exclamation-point" :size="14" /> No se pudo cargar la imagen.
        </p>
        <p data-media-path class="mt-1 break-all font-mono text-[12px] text-muted">{{ modelValue }}</p>
      </template>
      <div v-else class="flex flex-wrap items-center gap-2 text-[12px]">
        <UiIcon name="file" :size="14" class="text-muted" />
        <span data-media-path class="break-all font-mono text-[12px] text-muted">{{ modelValue }}</span>
        <a :href="src" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1 text-soft underline decoration-soft/40 underline-offset-4">
          <UiIcon name="external-link" :size="12" /> Abrir archivo<span class="sr-only"> en una pestaña nueva</span>
        </a>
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
@media (pointer: coarse) {
  .admin-btn--sm {
    min-height: 2.75rem;
  }
}
</style>
