<script setup lang="ts">
import { computed, reactive, toRaw, useId } from 'vue'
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
  errorFor: (path: string) => string
  pathPrefix: string
}>()
const block = defineModel<Record<string, any>>('block', { required: true })

const items = computed(() => Array.isArray(block.value.items) ? block.value.items as Record<string, any>[] : [])
const firstItem = computed<Record<string, any>>(() => items.value.find((item) => Boolean(item.src)) ?? items.value[0] ?? {})
const galleryFit = computed<ImageFit>(() => (isImageFit(block.value.fit) ? block.value.fit : 'contain'))
const columnsName = useId()
const originalAspect = computed(() => !block.value.aspect || block.value.aspect === 'original')
const originalAspectWarning = computed(() => originalAspect.value
  ? 'Alturas distintas al usar proporción original'
  : '')
// A row's input owns an in-flight upload. Never reuse it for a different row
// when an earlier gallery image is removed.
const keys = new WeakMap<object, string>()
function keyFor(item: Record<string, any>): string {
  const raw = toRaw(item)
  if (!keys.has(raw)) keys.set(raw, crypto.randomUUID())
  return keys.get(raw)!
}
const keyedItems = computed(() => items.value.map((item: Record<string, any>) => ({
  item,
  key: keyFor(item),
})))

function patch(changes: Record<string, unknown>) {
  block.value = { ...block.value, ...changes }
}

function removeKey(key: string) {
  const next = { ...block.value }
  delete next[key]
  block.value = next
}

function replaceItem(index: number, nextItem: Record<string, any>) {
  const current = items.value[index]
  if (current && !keys.has(toRaw(nextItem))) {
    const key = keyFor(current)
    keys.set(toRaw(nextItem), key)
  }
  patch({
    items: items.value.map((item, itemIndex) => itemIndex === index ? nextItem : item),
  })
}

function patchItem(index: number, changes: Record<string, any>) {
  const current = items.value[index]
  if (!current || typeof current !== 'object' || Array.isArray(current)) return
  replaceItem(index, { ...current, ...changes })
}

function itemPreviewRatio(item: Record<string, any>): string | undefined {
  return frameAspectStyle(item, block.value.aspect)?.aspectRatio
}

function itemPreviewBadge(item: Record<string, any>): string {
  return imagePreviewLabel({
    aspect: block.value.aspect ?? item.aspect,
    width: item.width,
    height: item.height,
    fit: galleryFit.value,
    fallbackAspect: 'original',
  })
}

function add() {
  patch({ items: [...items.value, { src: '', alt: '' }] })
}

function remove(index: number) {
  if (items.value.length <= 2) return
  patch({ items: items.value.filter((_, itemIndex) => itemIndex !== index) })
}

function move(index: number, delta: number) {
  const target = index + delta
  if (target < 0 || target >= items.value.length) return
  const nextItems = [...items.value]
  const [item] = nextItems.splice(index, 1)
  if (item) nextItems.splice(target, 0, item)
  patch({ items: nextItems })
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

function addItemAlt(index: number, key: string) {
  expandedAltKeys.add(key)
  const item = items.value[index]
  if (item && item.alt === undefined) patchItem(index, { alt: '' })
}

function onItemAlt(index: number, key: string, value: string | number) {
  expandedAltKeys.add(key)
  patchItem(index, { alt: String(value) })
}

function addItemField(index: number, key: 'caption' | 'credit') {
  patchItem(index, { [key]: '' })
}

function removeItemField(index: number, key: 'caption' | 'credit') {
  const item = items.value[index]
  if (!item) return
  const next = { ...item }
  delete next[key]
  replaceItem(index, next)
}

function removeGalleryCaption() {
  removeKey('caption')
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
            @change="patch({ columns: count })"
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
      @update:model-value="patch({ aspect: $event })"
      @update:fit="patch({ fit: $event })"
    />
    <p v-if="originalAspectWarning" class="flex items-center gap-1.5 text-[11px] leading-snug text-soft" role="note" title="Selecciona una proporción común si quieres alinear las imágenes.">
      <UiIcon name="triangle-exclamation-point" :size="12" class="shrink-0" /> {{ originalAspectWarning }}
    </p>
    <div v-if="block.caption === undefined" class="admin-detail-add admin-detail-add--compact">
      <span class="admin-detail-add__label">Añadir</span>
      <div class="admin-inline-fields">
        <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="patch({ caption: '' })"><UiIcon name="plus" :size="12" /> Pie de galería</button>
      </div>
    </div>
    <AdminDetailBlock v-else title="Pie de galería" remove-label="Quitar pie de galería" @remove="removeGalleryCaption">
      <AdminField label="Pie de galería" hide-label optional :error="errorFor(`${pathPrefix}.caption`)">
        <AdminText :model-value="block.caption ?? ''" :maxlength="500" placeholder="Descripción de la galería" :invalid="Boolean(errorFor(`${pathPrefix}.caption`))" @update:model-value="patch({ caption: String($event) })" />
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
            @update:model-value="patchItem(index, { src: String($event) })"
            @uploaded="patchItem(index, { width: $event.width, height: $event.height })"
            @update:focus="patchItem(index, { focus: $event })"
            @update:zoom="patchItem(index, { zoom: $event })"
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
            :focus="entry.item.darkFocus ?? entry.item.focus"
            :zoom="entry.item.darkZoom ?? entry.item.zoom"
            editable-frame
            :recommended-width="800"
            :compare-ratio="itemRatio(entry.item)"
            @update:model-value="patchItem(index, { darkSrc: String($event) || undefined })"
            @update:focus="patchItem(index, { darkFocus: $event })"
            @update:zoom="patchItem(index, { darkZoom: $event })"
          />
        </div>
        <div v-if="itemHasAddableDetails(entry.item, entry.key, index)" class="admin-detail-add admin-detail-add--compact mt-2">
          <span class="admin-detail-add__label">Añadir</span>
          <div class="admin-inline-fields">
            <button v-if="!itemAltVisible(entry.item, entry.key, index)" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addItemAlt(index, entry.key)"><UiIcon name="plus" :size="12" /> Texto alternativo</button>
            <button v-if="entry.item.caption === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addItemField(index, 'caption')"><UiIcon name="plus" :size="12" /> Pie</button>
            <button v-if="entry.item.credit === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addItemField(index, 'credit')"><UiIcon name="plus" :size="12" /> Crédito</button>
          </div>
        </div>
        <div v-if="itemHasDetails(entry.item, entry.key, index)" class="admin-details mt-2">
          <AdminDetailBlock v-if="itemAltVisible(entry.item, entry.key, index)" title="Texto alternativo" required :removable="false">
            <AdminField label="Texto alternativo" hide-label required :error="errorFor(`${pathPrefix}.items.${index}.alt`)">
              <AdminText :model-value="entry.item.alt ?? ''" placeholder="Describe la imagen" :maxlength="500" :invalid="Boolean(errorFor(`${pathPrefix}.items.${index}.alt`))" @update:model-value="onItemAlt(index, entry.key, $event)" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="entry.item.caption !== undefined" title="Pie" remove-label="Quitar pie" @remove="removeItemField(index, 'caption')">
            <AdminField label="Pie" hide-label optional :error="errorFor(`${pathPrefix}.items.${index}.caption`)">
              <AdminText :model-value="entry.item.caption ?? ''" :maxlength="500" :invalid="Boolean(errorFor(`${pathPrefix}.items.${index}.caption`))" @update:model-value="patchItem(index, { caption: String($event) })" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="entry.item.credit !== undefined" title="Crédito" remove-label="Quitar crédito" @remove="removeItemField(index, 'credit')">
            <AdminField label="Crédito" hide-label optional :error="errorFor(`${pathPrefix}.items.${index}.credit`)">
              <AdminText :model-value="entry.item.credit ?? ''" :maxlength="300" :invalid="Boolean(errorFor(`${pathPrefix}.items.${index}.credit`))" @update:model-value="patchItem(index, { credit: String($event) })" />
            </AdminField>
          </AdminDetailBlock>
        </div>
      </div>
    </div>
    <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="items.length >= 12" @click="add"><UiIcon name="plus" :size="12" /> Añadir imagen</button>
  </div>
</template>
