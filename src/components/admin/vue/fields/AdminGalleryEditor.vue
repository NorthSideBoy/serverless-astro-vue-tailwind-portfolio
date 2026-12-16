<script setup lang="ts">
import { computed, reactive, useId } from 'vue'
import { frameAspectStyle } from '@/data/imageAspect'
import { isImageFit, type ImageFit } from '@/data/imageFit'
import { imagePreviewLabel } from '@/components/admin/lib/imageLabels'
import AdminField from './AdminField.vue'
import AdminMediaField from './AdminMediaField.vue'
import AdminAspectField from './AdminAspectField.vue'
import AdminText from './AdminText.vue'
import AdminDetailBlock from '../editors/AdminDetailBlock.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  block: Record<string, any>
  errorFor: (path: string) => string
  pathPrefix: string
}>()

const items = computed(() => Array.isArray(props.block.items) ? props.block.items : [])
const firstItem = computed<Record<string, any>>(() => items.value.find((item) => Boolean(item.src)) ?? items.value[0] ?? {})
const galleryFit = computed<ImageFit>(() => (isImageFit(props.block.fit) ? props.block.fit : 'contain'))
const columnsName = useId()
const originalAspect = computed(() => !props.block.aspect || props.block.aspect === 'original')
const originalAspectWarning = computed(() => originalAspect.value
  ? 'Alturas distintas al usar proporción original'
  : '')
// A row's input owns an in-flight upload. Never reuse it for a different row
// when an earlier gallery image is removed.
const keys = new WeakMap<object, string>()
const keyedItems = computed(() => items.value.map((item: Record<string, any>) => {
  if (!keys.has(item)) keys.set(item, crypto.randomUUID())
  return { item, key: keys.get(item)! }
}))

function itemPreviewRatio(item: Record<string, any>): string | undefined {
  return frameAspectStyle(item, props.block.aspect)?.aspectRatio
}

function itemPreviewBadge(item: Record<string, any>): string {
  return imagePreviewLabel({
    aspect: props.block.aspect ?? item.aspect,
    width: item.width,
    height: item.height,
    fit: galleryFit.value,
    fallbackAspect: 'original',
  })
}

function add() {
  if (!Array.isArray(props.block.items)) props.block.items = []
  props.block.items.push({ src: '', alt: '' })
}

function remove(index: number) {
  if (!Array.isArray(props.block.items) || props.block.items.length <= 2) return
  props.block.items.splice(index, 1)
}

function move(index: number, delta: number) {
  if (!Array.isArray(props.block.items)) return
  const target = index + delta
  if (target < 0 || target >= props.block.items.length) return
  const [item] = props.block.items.splice(index, 1)
  if (item) props.block.items.splice(target, 0, item)
}

function itemRatio(item: Record<string, any>): number | undefined {
  const width = Number(item.width)
  const height = Number(item.height)
  return width > 0 && height > 0 ? width / height : undefined
}

const expandedAltKeys = reactive(new Set<string>())

function itemAltVisible(item: Record<string, any>, key: string, index: number): boolean {
  return Boolean(String(item.alt ?? '').trim())
    || expandedAltKeys.has(key)
    || Boolean(props.errorFor(`${props.pathPrefix}.items.${index}.alt`))
}

function itemHasAddableDetails(item: Record<string, any>, key: string, index: number): boolean {
  return !itemAltVisible(item, key, index)
    || item.caption === undefined
    || item.credit === undefined
}

function itemHasDetails(item: Record<string, any>, key: string, index: number): boolean {
  return itemAltVisible(item, key, index)
    || item.caption !== undefined
    || item.credit !== undefined
}

function addItemAlt(item: Record<string, any>, key: string) {
  expandedAltKeys.add(key)
  if (item.alt === undefined) item.alt = ''
}

function onItemAlt(item: Record<string, any>, key: string, value: string | number) {
  expandedAltKeys.add(key)
  item.alt = String(value)
}

function addItemField(item: Record<string, any>, key: 'caption' | 'credit') {
  item[key] = ''
}

function removeItemField(item: Record<string, any>, key: 'caption' | 'credit') {
  delete item[key]
}

function removeGalleryCaption() {
  delete props.block.caption
}
</script>

<template>
  <div class="space-y-3">
    <fieldset class="min-w-0">
      <legend class="admin-choice-legend">Columnas</legend>
      <div class="admin-choice-row">
        <label
          v-for="count in [2, 3]"
          :key="count"
          class="admin-choice"
          :class="{ 'admin-choice--active': (block.columns ?? 2) === count }"
        >
          <input
            class="sr-only"
            type="radio"
            :name="columnsName"
            :value="count"
            :checked="(block.columns ?? 2) === count"
            @change="block.columns = count"
          />
          <span>{{ count }} columnas</span>
        </label>
      </div>
    </fieldset>
    <AdminAspectField
      :model-value="block.aspect"
      :src="firstItem.src ?? ''"
      :dark-src="firstItem.darkSrc ?? ''"
      :width="firstItem.width"
      :height="firstItem.height"
      :fit="galleryFit"
      allow-fit
      fit-label="Ajuste de la galería"
      fallback-aspect="original"
      label="Proporción de la galería"
      @update:model-value="block.aspect = $event"
      @update:fit="block.fit = $event"
    />
    <p v-if="originalAspectWarning" class="flex items-center gap-1.5 text-[11px] leading-snug text-soft" role="note" title="Elige una proporción común si quieres alinear las imágenes.">
      <UiIcon name="triangle-exclamation-point" :size="12" class="shrink-0" /> {{ originalAspectWarning }}
    </p>
    <div v-if="block.caption === undefined" class="admin-detail-add admin-detail-add--compact">
      <span class="admin-detail-add__label">Añadir</span>
      <div class="admin-inline-fields">
        <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="block.caption = ''"><UiIcon name="plus" :size="12" /> Pie de galería</button>
      </div>
    </div>
    <AdminDetailBlock v-else title="Pie de galería" remove-label="Quitar pie de galería" @remove="removeGalleryCaption">
      <AdminField label="Pie de galería" hide-label optional :error="errorFor(`${pathPrefix}.caption`)">
        <AdminText :model-value="block.caption ?? ''" :maxlength="500" placeholder="Descripción de la galería" :invalid="Boolean(errorFor(`${pathPrefix}.caption`))" @update:model-value="block.caption = String($event)" />
      </AdminField>
    </AdminDetailBlock>
    <div class="space-y-3">
      <div v-for="(entry, index) in keyedItems" :key="entry.key" class="admin-subpanel p-3">
        <div class="mb-2 flex items-center justify-between gap-2">
          <span class="admin-section-label">Imagen {{ String(index + 1).padStart(2, '0') }}</span>
          <div class="flex items-center gap-1">
            <button type="button" class="admin-icon-btn" :disabled="index === 0" :aria-label="`Mover imagen ${index + 1} arriba`" :title="index === 0 ? undefined : 'Mover arriba'" @click="move(index, -1)"><UiIcon name="arrow-up" :size="12" /></button>
            <button type="button" class="admin-icon-btn" :disabled="index === items.length - 1" :aria-label="`Mover imagen ${index + 1} abajo`" :title="index === items.length - 1 ? undefined : 'Mover abajo'" @click="move(index, 1)"><UiIcon name="arrow-down" :size="12" /></button>
            <button type="button" class="admin-icon-btn" :disabled="items.length <= 2" aria-label="Eliminar imagen" @click="remove(index)"><UiIcon name="trash" :size="12" /></button>
          </div>
        </div>
        <div class="admin-pair">
          <AdminMediaField
            label="Imagen"
            scope="articles"
            :model-value="entry.item.src"
            required
            :error="errorFor(`${pathPrefix}.items.${index}.src`)"
            :preview-ratio="itemPreviewRatio(entry.item) ?? 'natural'"
            :preview-fit="galleryFit"
            :preview-badge="itemPreviewBadge(entry.item)"
            :focus="entry.item.focus"
            :zoom="entry.item.zoom"
            editable-frame
            :intrinsic-width="entry.item.width"
            :intrinsic-height="entry.item.height"
            :recommended-width="800"
            @update:model-value="entry.item.src = String($event)"
            @uploaded="entry.item.width = $event.width; entry.item.height = $event.height"
            @update:focus="entry.item.focus = $event"
            @update:zoom="entry.item.zoom = $event"
          />
          <AdminMediaField
            label="Variante oscura"
            scope="articles"
            optional
            :model-value="entry.item.darkSrc ?? ''"
            :error="errorFor(`${pathPrefix}.items.${index}.darkSrc`)"
            :preview-ratio="itemPreviewRatio(entry.item) ?? 'natural'"
            :preview-fit="galleryFit"
            :preview-badge="itemPreviewBadge(entry.item)"
            :focus="entry.item.darkFocus"
            :zoom="entry.item.darkZoom"
            editable-frame
            :recommended-width="800"
            :compare-ratio="itemRatio(entry.item)"
            @update:model-value="entry.item.darkSrc = String($event) || undefined"
            @update:focus="entry.item.darkFocus = $event"
            @update:zoom="entry.item.darkZoom = $event"
          />
        </div>
        <div v-if="itemHasAddableDetails(entry.item, entry.key, index)" class="admin-detail-add admin-detail-add--compact mt-2">
          <span class="admin-detail-add__label">Añadir</span>
          <div class="admin-inline-fields">
            <button v-if="!itemAltVisible(entry.item, entry.key, index)" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addItemAlt(entry.item, entry.key)"><UiIcon name="plus" :size="12" /> Texto alternativo</button>
            <button v-if="entry.item.caption === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addItemField(entry.item, 'caption')"><UiIcon name="plus" :size="12" /> Pie</button>
            <button v-if="entry.item.credit === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addItemField(entry.item, 'credit')"><UiIcon name="plus" :size="12" /> Crédito</button>
          </div>
        </div>
        <div v-if="itemHasDetails(entry.item, entry.key, index)" class="admin-details mt-2">
          <AdminDetailBlock v-if="itemAltVisible(entry.item, entry.key, index)" title="Texto alternativo" required :removable="false">
            <AdminField label="Texto alternativo" hide-label required :error="errorFor(`${pathPrefix}.items.${index}.alt`)">
              <AdminText :model-value="entry.item.alt ?? ''" placeholder="Describe la imagen" :maxlength="500" :invalid="Boolean(errorFor(`${pathPrefix}.items.${index}.alt`))" @update:model-value="onItemAlt(entry.item, entry.key, $event)" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="entry.item.caption !== undefined" title="Pie" remove-label="Quitar pie" @remove="removeItemField(entry.item, 'caption')">
            <AdminField label="Pie" hide-label optional :error="errorFor(`${pathPrefix}.items.${index}.caption`)">
              <AdminText :model-value="entry.item.caption ?? ''" :maxlength="500" :invalid="Boolean(errorFor(`${pathPrefix}.items.${index}.caption`))" @update:model-value="entry.item.caption = String($event)" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="entry.item.credit !== undefined" title="Crédito" remove-label="Quitar crédito" @remove="removeItemField(entry.item, 'credit')">
            <AdminField label="Crédito" hide-label optional :error="errorFor(`${pathPrefix}.items.${index}.credit`)">
              <AdminText :model-value="entry.item.credit ?? ''" :maxlength="300" :invalid="Boolean(errorFor(`${pathPrefix}.items.${index}.credit`))" @update:model-value="entry.item.credit = String($event)" />
            </AdminField>
          </AdminDetailBlock>
        </div>
      </div>
    </div>
    <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="items.length >= 12" @click="add"><UiIcon name="plus" :size="12" /> Añadir imagen</button>
  </div>
</template>
