<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { imageFitClass, type ImageFit } from '@/data/imageFit'
import {
  IMAGE_FOCUS_MAX,
  IMAGE_FOCUS_MIN,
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
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  src: string
  label: string
  inputId: string
  modelValue: string
  focus?: ImageFocus
  zoom?: number
  editableFrame?: boolean
  framedPreview?: boolean
  resolvedPreviewRatio?: string
  previewFit?: ImageFit
  previewBadge?: string
  monochrome?: boolean
  advisories?: { text: string; detail: string }[]
}>(), {
  focus: undefined,
  zoom: undefined,
  editableFrame: false,
  framedPreview: false,
  resolvedPreviewRatio: '',
  previewFit: 'cover',
  previewBadge: '',
  monochrome: false,
  advisories: () => [],
})

const emit = defineEmits<{
  'update:focus': [value: ImageFocus]
  'update:zoom': [value: number]
  reset: []
  loaded: [size: { width: number; height: number }]
}>()

const failed = ref(false)
const fineOpen = ref(false)
const dragging = ref(false)
const viewport = ref<HTMLElement | null>(null)
let pointerId: number | null = null
let pointerStart: { x: number; y: number } | null = null

const focusValue = computed(() => normalizeImageFocus(props.focus))
const zoomValue = computed(() => normalizeImageZoom(props.zoom))
const frameStyle = computed(() => imageFocusStyle(focusValue.value, zoomValue.value))
const zoomText = computed(() => `${zoomValue.value.toFixed(2).replace(/\.?0+$/, '')}×`)
const framingAnnouncement = computed(() => (
  `Foco horizontal ${focusValue.value.x} %, vertical ${focusValue.value.y} %, zoom ${zoomText.value}`
))
const hasCustomFraming = computed(() => focusValue.value.x !== 50
  || focusValue.value.y !== 50
  || zoomValue.value !== 1)
const focusHintId = `${props.inputId}-focus-hint`

function sendFocus(next: ImageFocus) {
  const normalized = normalizeImageFocus(next)
  if (normalized.x === focusValue.value.x && normalized.y === focusValue.value.y) return
  emit('update:focus', normalized)
}

function sendZoom(value: number) {
  const next = clampImageZoom(value)
  if (next === zoomValue.value) return
  emit('update:zoom', next)
}

function updateFocusAxis(axis: 'x' | 'y', event: Event) {
  sendFocus({
    ...focusValue.value,
    [axis]: clampFocusCoordinate(Number((event.target as HTMLInputElement).value)),
  })
}

function focusFromPointer(event: PointerEvent) {
  const element = viewport.value
  if (!element) return
  const rect = element.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  sendFocus({
    x: clampFocusCoordinate(((event.clientX - rect.left) / rect.width) * 100),
    y: clampFocusCoordinate(((event.clientY - rect.top) / rect.height) * 100),
  })
}

function onPointerDown(event: PointerEvent) {
  if (!props.editableFrame || !props.modelValue) return
  if (event.pointerType === 'mouse' && event.button !== 0) return
  event.preventDefault()
  pointerId = event.pointerId
  pointerStart = { x: event.clientX, y: event.clientY }
  dragging.value = false
  const element = event.currentTarget as HTMLElement
  element.setPointerCapture?.(event.pointerId)
  element.focus({ preventScroll: true })
}

function onPointerMove(event: PointerEvent) {
  if (pointerId === null || event.pointerId !== pointerId) return
  if (!dragging.value) {
    if (!pointerStart) return
    if (Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y) < 3) return
    dragging.value = true
  }
  focusFromPointer(event)
}

function onPointerEnd(event: PointerEvent) {
  if (pointerId === null || event.pointerId !== pointerId) return
  const wasDragging = dragging.value
  dragging.value = false
  pointerId = null
  pointerStart = null
  const element = event.currentTarget as HTMLElement
  if (element.hasPointerCapture?.(event.pointerId)) element.releasePointerCapture(event.pointerId)
  if (!wasDragging && event.type === 'pointerup') focusFromPointer(event)
}

function onKeydown(event: KeyboardEvent) {
  if (!props.editableFrame) return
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
  sendFocus({ x: clampFocusCoordinate(x), y: clampFocusCoordinate(y) })
}

function reportSize(image: HTMLImageElement | null) {
  if (!image?.naturalWidth || !image.naturalHeight) return
  emit('loaded', { width: image.naturalWidth, height: image.naturalHeight })
}

function onLoad(event: Event) {
  reportSize(event.target as HTMLImageElement | null)
}

function measureCached() {
  const image = viewport.value?.querySelector('img') as HTMLImageElement | null
  if (image?.complete) reportSize(image)
}

watch(() => props.src, () => {
  failed.value = false
  void nextTick(measureCached)
})
onMounted(() => {
  void nextTick(measureCached)
})
</script>

<template>
  <div
    v-if="src && !failed"
    ref="viewport"
    class="admin-media-preview"
    :class="{
      'admin-media-preview--framed': framedPreview,
      'admin-media-preview--editable': editableFrame && framedPreview,
      'admin-media-preview--dragging': dragging,
    }"
    :style="resolvedPreviewRatio ? { aspectRatio: resolvedPreviewRatio } : undefined"
    :tabindex="editableFrame && framedPreview ? 0 : undefined"
    :role="editableFrame && framedPreview ? 'group' : undefined"
    :aria-label="editableFrame && framedPreview ? `Encuadre de ${label}. Haz clic, arrastra el punto o usa las flechas para moverlo.` : undefined"
    :aria-describedby="editableFrame && framedPreview ? focusHintId : undefined"
    :title="editableFrame && framedPreview ? 'Haz clic o arrastra el punto para mover el foco' : undefined"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerEnd"
    @pointercancel="onPointerEnd"
    @keydown="onKeydown"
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
      @load="onLoad"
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
      Haz clic o arrastra sobre la vista previa para situar el punto de interés. Con el teclado, usa las flechas para moverlo; Mayús mueve diez veces más e Inicio lo centra.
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
        @click="emit('reset')"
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
          @input="sendZoom(Number(($event.target as HTMLInputElement).value))"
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
            aria-label="Posición vertical del encuadre"
            @input="updateFocusAxis('y', $event)"
          />
          <output class="admin-frame-controls__value">{{ focusValue.y }} %</output>
        </label>
      </div>
      <p v-if="previewFit === 'fill'" class="text-[11px] leading-snug text-muted">Rellenar deforma la imagen; el foco solo centra el zoom.</p>
    </div>
    <p class="sr-only" role="status" aria-live="polite" aria-atomic="true">{{ framingAnnouncement }}</p>
  </template>
  <ul v-if="advisories.length" class="admin-media-advisories" role="note">
    <li v-for="note in advisories" :key="note.text" :title="note.detail">
      <UiIcon name="triangle-exclamation-point" :size="12" class="shrink-0" />
      <span>{{ note.text }}</span>
      <span class="sr-only">: {{ note.detail }}</span>
    </li>
  </ul>
</template>


<style scoped>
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
</style>