<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import {
  IMAGE_ASPECT_PRESETS,
  aspectValueForRatio,
  dimensionsSummary,
  isValidAspect,
  parseAspectRatio,
  reduceRatio,
  type ImageAspectPreset,
} from '@/data/imageAspect'
import {
  IMAGE_FIT_ADVANCED_OPTIONS,
  IMAGE_FIT_PRIMARY_OPTIONS,
  imageFitLabel,
  isImageFit,
  type ImageFit,
} from '@/data/imageFit'
import { mediaUrl } from '@/components/admin/lib/format'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  modelValue?: string
  src?: string
  darkSrc?: string
  width?: number | null
  height?: number | null
  fit?: ImageFit
  allowFit?: boolean
  fitLabel?: string
  allowOriginal?: boolean
  allowCustom?: boolean
  locked?: boolean
  label?: string
  hint?: string
  fallbackAspect?: string
}>(), {
  modelValue: '',
  src: '',
  darkSrc: '',
  width: undefined,
  height: undefined,
  fit: 'cover',
  allowFit: false,
  fitLabel: 'Ajuste',
  allowOriginal: true,
  allowCustom: true,
  locked: false,
  label: 'Proporción',
  hint: '',
  fallbackAspect: '',
})

const emit = defineEmits<{
  'update:modelValue': [value: string]
  'update:fit': [value: ImageFit]
}>()
const radioName = useId()
const fitRadioName = useId()

const detected = ref<{ width: number; height: number } | null>(null)
const customWidth = ref<number | null>(16)
const customHeight = ref<number | null>(10)
const customActive = ref(false)
let measureToken = 0

function measureImage() {
  const token = ++measureToken
  detected.value = null
  const path = props.src || props.darkSrc
  if (!path || typeof Image === 'undefined') return
  const image = new Image()
  image.onload = () => {
    if (token !== measureToken) return
    if (image.naturalWidth > 0 && image.naturalHeight > 0) {
      detected.value = { width: image.naturalWidth, height: image.naturalHeight }
    }
  }
  image.onerror = () => {
    if (token === measureToken) detected.value = null
  }
  image.src = mediaUrl(path)
}

watch(() => [props.src, props.darkSrc] as const, () => {
  measureImage()
}, { immediate: true })

onBeforeUnmount(() => {
  measureToken += 1
})

const knownDims = computed(() => {
  if (detected.value) return detected.value
  if (props.width && props.height && props.width > 0 && props.height > 0) {
    return { width: props.width, height: props.height }
  }
  return null
})

const fitValue = computed<ImageFit>(() => (isImageFit(props.fit) ? props.fit : 'cover'))
const advancedOpen = ref(IMAGE_FIT_ADVANCED_OPTIONS.some((option) => option.value === fitValue.value))
const isAdvancedFit = computed(() => IMAGE_FIT_ADVANCED_OPTIONS.some((option) => option.value === fitValue.value))

watch(fitValue, (value) => {
  if (IMAGE_FIT_ADVANCED_OPTIONS.some((option) => option.value === value)) advancedOpen.value = true
})

const selected = computed(() => {
  if (isValidAspect(props.modelValue)) return props.modelValue
  if (props.width && props.height) {
    const preset = IMAGE_ASPECT_PRESETS.find((entry) => Math.abs(entry.width / entry.height - props.width! / props.height!) < 0.005)
    if (preset) return preset.value
    const reduced = reduceRatio(props.width, props.height)
    const ratio = `${reduced.width}/${reduced.height}`
    if (isValidAspect(ratio)) return ratio
  }
  if (props.fallbackAspect) return props.fallbackAspect
  return props.allowOriginal ? 'original' : '16/10'
})

const isCustomSelected = computed(() => selected.value !== 'original'
  && !IMAGE_ASPECT_PRESETS.some((preset) => preset.value === selected.value))

watch(selected, (value) => {
  if (value !== 'original' && !IMAGE_ASPECT_PRESETS.some((preset) => preset.value === value)) {
    const ratio = parseAspectRatio(value)
    if (ratio) {
      customWidth.value = ratio.width
      customHeight.value = ratio.height
      customActive.value = true
    }
  } else if (customActive.value) {
    customActive.value = false
  }
}, { immediate: true })

const customRatioCss = computed(() => {
  if (!customWidth.value || !customHeight.value || customWidth.value < 1 || customHeight.value < 1) return undefined
  return `${customWidth.value} / ${customHeight.value}`
})

const customError = computed(() => (
  customActive.value && !customRatioCss.value
    ? 'Escribe dos números mayores que cero.'
    : ''
))

const dimensionsText = computed(() => {
  if (!knownDims.value) return ''
  return dimensionsSummary(knownDims.value.width, knownDims.value.height) ?? ''
})

const PRIMARY_ASPECT_VALUES = new Set(['16/10', '16/9', '4/3', '1/1'])
const primaryAspectPresets = IMAGE_ASPECT_PRESETS.filter((preset) => PRIMARY_ASPECT_VALUES.has(preset.value))
const moreAspectPresets = IMAGE_ASPECT_PRESETS.filter((preset) => !PRIMARY_ASPECT_VALUES.has(preset.value))
const selectedMorePreset = computed(() => moreAspectPresets.find((preset) => preset.value === selected.value) ?? null)
const moreMenu = ref<HTMLDetailsElement | null>(null)

function selectMoreOption(value: ImageAspectPreset) {
  selectOption(value)
  if (moreMenu.value) moreMenu.value.open = false
}

const currentRatio = computed(() => parseAspectRatio(selected.value))
const canSwapOrientation = computed(() => {
  const ratio = currentRatio.value
  return !props.locked
    && selected.value !== 'original'
    && Boolean(ratio)
    && ratio!.width !== ratio!.height
})
const swappedLabel = computed(() => {
  const ratio = currentRatio.value
  return ratio ? `${ratio.height}:${ratio.width}` : ''
})

function swapOrientation() {
  const ratio = currentRatio.value
  if (!ratio) return
  const value = aspectValueForRatio(ratio.height, ratio.width)
  if (value) emit('update:modelValue', value)
}

function onAdvancedToggle(event: Event) {
  advancedOpen.value = (event.target as HTMLDetailsElement).open
}

function iconStyle(aspect: number): Record<string, string> {
  if (!Number.isFinite(aspect) || aspect <= 0) return { width: '24px', height: '18px' }
  const maxWidth = 28
  const maxHeight = 22
  if (aspect >= 1) {
    const width = maxWidth
    return { width: `${width}px`, height: `${Math.max(7, Math.round(width / aspect))}px` }
  }
  const height = maxHeight
  return { width: `${Math.max(7, Math.round(height * aspect))}px`, height: `${height}px` }
}

function optionIconStyle(value: string): Record<string, string> {
  if (value === 'original') {
    const aspect = knownDims.value ? knownDims.value.width / knownDims.value.height : 1.6
    return iconStyle(aspect)
  }
  if (value === '__custom__') {
    if (customRatioCss.value && customWidth.value && customHeight.value) {
      return iconStyle(customWidth.value / customHeight.value)
    }
    return iconStyle(1.5)
  }
  const ratio = parseAspectRatio(value)
  return iconStyle(ratio ? ratio.width / ratio.height : 1.6)
}

function selectOption(value: ImageAspectPreset | 'original' | '__custom__') {
  if (value === '__custom__') {
    const current = parseAspectRatio(selected.value)
    if (current) {
      customWidth.value = current.width
      customHeight.value = current.height
    } else if (knownDims.value) {
      const reduced = reduceRatio(knownDims.value.width, knownDims.value.height)
      customWidth.value = Math.min(9999, reduced.width)
      customHeight.value = Math.min(9999, reduced.height)
    } else {
      customWidth.value = 16
      customHeight.value = 10
    }
    customActive.value = true
    if (customRatioCss.value) emit('update:modelValue', `${customWidth.value}/${customHeight.value}`)
    return
  }
  if (value === selected.value) return
  emit('update:modelValue', value)
}

function updateCustom(part: 'width' | 'height', event: Event) {
  const raw = Number((event.target as HTMLInputElement).value)
  const next = Number.isFinite(raw) && raw > 0 ? Math.min(9999, Math.round(raw)) : null
  if (part === 'width') customWidth.value = next
  else customHeight.value = next
  if (customRatioCss.value && customWidth.value && customHeight.value) {
    emit('update:modelValue', `${customWidth.value}/${customHeight.value}`)
  }
}

function resetToOriginal() {
  emit('update:modelValue', 'original')
}

function selectFit(value: ImageFit) {
  if (value === fitValue.value) return
  emit('update:fit', value)
}
</script>

<template>
  <div class="admin-aspect-editor" :class="{ 'admin-aspect-editor--locked': locked }">
    <div class="min-w-0 flex-1 space-y-2">
      <fieldset v-if="!locked">
        <legend class="admin-choice-legend">{{ label }}</legend>
        <div class="admin-choice-row">
          <label
            v-if="allowOriginal"
            class="admin-choice"
            :class="{ 'admin-choice--active': selected === 'original' }"
            title="Proporción original de la imagen"
          >
            <input
              class="sr-only"
              type="radio"
              :name="radioName"
              value="original"
              :checked="selected === 'original'"
              @change="selectOption('original')"
            />
            <span class="admin-aspect-icon" aria-hidden="true">
              <span class="admin-aspect-shape" :style="optionIconStyle('original')" />
            </span>
            <span>Original</span>
          </label>
          <label
            v-for="preset in primaryAspectPresets"
            :key="preset.value"
            class="admin-choice"
            :class="{ 'admin-choice--active': selected === preset.value }"
            :title="`Proporción ${preset.label}`"
          >
            <input
              class="sr-only"
              type="radio"
              :name="radioName"
              :value="preset.value"
              :checked="selected === preset.value"
              @change="selectOption(preset.value)"
            />
            <span class="admin-aspect-icon" aria-hidden="true">
              <span class="admin-aspect-shape" :style="optionIconStyle(preset.value)" />
            </span>
            <span>{{ preset.label }}</span>
          </label>
          <label
            v-if="allowCustom"
            class="admin-choice"
            :class="{ 'admin-choice--active': isCustomSelected || customActive }"
            title="Proporción personalizada"
          >
            <input
              class="sr-only"
              type="radio"
              :name="radioName"
              value="__custom__"
              :checked="isCustomSelected || customActive"
              @change="selectOption('__custom__')"
            />
            <span class="admin-aspect-icon" aria-hidden="true">
              <span class="admin-aspect-shape admin-aspect-shape--custom" :style="optionIconStyle('__custom__')" />
            </span>
            <span>Otra</span>
          </label>
          <details ref="moreMenu" class="admin-aspect-more">
            <summary class="admin-choice admin-aspect-more__summary" :class="{ 'admin-choice--active': Boolean(selectedMorePreset) }">
              Más
              <span v-if="selectedMorePreset" class="admin-aspect-more__current">{{ selectedMorePreset.label }}</span>
            </summary>
            <div class="admin-aspect-more__menu">
              <label
                v-for="preset in moreAspectPresets"
                :key="preset.value"
                class="admin-choice"
                :class="{ 'admin-choice--active': selected === preset.value }"
                :title="`Proporción ${preset.label}`"
              >
                <input
                  class="sr-only"
                  type="radio"
                  :name="radioName"
                  :value="preset.value"
                  :checked="selected === preset.value"
                  @change="selectMoreOption(preset.value)"
                />
                <span class="admin-aspect-icon" aria-hidden="true">
                  <span class="admin-aspect-shape" :style="optionIconStyle(preset.value)" />
                </span>
                <span>{{ preset.label }}</span>
              </label>
            </div>
          </details>
        </div>
        <div v-if="customActive" class="admin-aspect-custom">
          <span class="text-[11px] text-muted">Personalizada</span>
          <span class="flex items-center gap-1">
            <input
              :value="customWidth ?? ''"
              type="number"
              min="1"
              max="9999"
              class="admin-control w-16 text-center text-[13px] tabular-nums"
              aria-label="Proporción personalizada: ancho"
              @input="updateCustom('width', $event)"
            />
            <span class="text-muted">:</span>
            <input
              :value="customHeight ?? ''"
              type="number"
              min="1"
              max="9999"
              class="admin-control w-16 text-center text-[13px] tabular-nums"
              aria-label="Proporción personalizada: alto"
              @input="updateCustom('height', $event)"
            />
          </span>
        </div>
        <p v-if="customError" class="text-[11px] text-danger" role="alert">{{ customError }}</p>
      </fieldset>

      <fieldset v-if="allowFit">
        <legend class="admin-choice-legend">{{ fitLabel }}</legend>
        <div class="admin-choice-row">
          <label
            v-for="option in IMAGE_FIT_PRIMARY_OPTIONS"
            :key="option.value"
            class="admin-choice"
            :class="{ 'admin-choice--active': fitValue === option.value }"
            :title="option.hint"
          >
            <input
              class="sr-only"
              type="radio"
              :name="fitRadioName"
              :value="option.value"
              :checked="fitValue === option.value"
              @change="selectFit(option.value)"
            />
            <span>{{ option.label }}</span>
          </label>
          <details class="admin-aspect-more" :open="advancedOpen" @toggle="onAdvancedToggle">
            <summary class="admin-choice admin-aspect-more__summary" :class="{ 'admin-choice--active': isAdvancedFit }">
              Avanzado
              <span v-if="isAdvancedFit" class="admin-aspect-more__current">{{ imageFitLabel(fitValue) }}</span>
            </summary>
            <div class="admin-aspect-more__menu">
              <label
                v-for="option in IMAGE_FIT_ADVANCED_OPTIONS"
                :key="option.value"
                class="admin-choice"
                :class="{ 'admin-choice--active': fitValue === option.value }"
                :title="option.hint"
              >
                <input
                  class="sr-only"
                  type="radio"
                  :name="fitRadioName"
                  :value="option.value"
                  :checked="fitValue === option.value"
                  @change="selectFit(option.value)"
                />
                <span>{{ option.label }}</span>
              </label>
            </div>
          </details>
        </div>
        <p v-if="fitValue === 'fill'" class="admin-aspect-warning" role="note">Rellenar deforma la imagen.</p>
      </fieldset>

      <p v-if="hint" class="sr-only">{{ hint }}</p>

      <div class="admin-aspect-footer">
        <p v-if="dimensionsText" class="font-mono text-[11px] text-muted">{{ dimensionsText }}</p>
        <p v-else-if="src" class="text-[11px] text-muted">Midiendo…</p>
        <div class="ml-auto flex items-center gap-1">
          <button
            v-if="canSwapOrientation"
            type="button"
            class="admin-icon-btn"
            :aria-label="`Intercambiar a ${swappedLabel}`"
            :title="`Intercambiar a ${swappedLabel}`"
            @click="swapOrientation"
          >
            <UiIcon name="refresh-cw" :size="13" />
          </button>
          <button
            v-if="!locked && allowOriginal && selected !== 'original' && src"
            type="button"
            class="admin-icon-btn"
            aria-label="Usar proporción original"
            title="Usar proporción original"
            @click="resetToOriginal"
          >
            <UiIcon name="rotate-ccw" :size="13" />
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-aspect-editor {
  min-width: 0;
}

.admin-aspect-icon {
  display: grid;
  width: 1.75rem;
  height: 1.375rem;
  place-items: center;
}

.admin-aspect-shape {
  display: block;
  max-width: 28px;
  max-height: 22px;
  border: 1px solid currentColor;
  border-radius: 2px;
  opacity: 0.8;
}

.admin-aspect-shape--custom {
  border-style: dashed;
}

.admin-aspect-more {
  position: relative;
}

.admin-aspect-more[open] {
  flex-basis: 100%;
}

.admin-aspect-more__summary {
  list-style: none;
}

.admin-aspect-more__summary::-webkit-details-marker {
  display: none;
}

.admin-aspect-more__summary::after {
  content: '▾';
  color: var(--c-muted);
  font-size: 9px;
}

.admin-aspect-more[open] > .admin-aspect-more__summary::after {
  content: '▴';
}

.admin-aspect-more__current {
  border: 1px solid color-mix(in srgb, var(--c-soft) 35%, var(--c-line));
  padding: 0 0.2rem;
  color: var(--c-soft);
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.admin-aspect-more__menu {
  display: flex;
  flex-wrap: wrap;
  gap: 0.3rem;
  max-width: 100%;
  margin-top: 0.3rem;
  border: 1px solid var(--c-line);
  background-color: var(--c-section);
  padding: 0.3rem;
}

.admin-aspect-custom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.5rem;
  margin-top: 0.4rem;
}

.admin-aspect-warning {
  margin-top: 0.3rem;
  border: 1px solid var(--c-line);
  background-color: color-mix(in srgb, var(--c-page) 30%, transparent);
  padding: 0.15rem 0.4rem;
  color: var(--c-soft);
  font-size: 11px;
  line-height: 1.35;
}

.admin-aspect-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.6rem;
  min-height: 1.75rem;
}

</style>
