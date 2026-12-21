<script setup lang="ts">
import AdminInlineEditor from './AdminInlineEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { textNode } from '@/components/admin/lib/blocks'

type ListItem = { segments: unknown[]; children?: ListItem[] }

const props = withDefaults(defineProps<{
  footnoteIds: string[]
  errorFor: (path: string) => string
  pathPrefix: string
  depth?: number
}>(), { depth: 0 })
const items = defineModel<ListItem[]>('items', { default: () => [] })

function update(next: ListItem[]) {
  items.value = next
}

function replace(index: number, nextItem: ListItem) {
  update(items.value.map((item, itemIndex) => itemIndex === index ? nextItem : item))
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= items.value.length) return
  const next = [...items.value]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  update(next)
}

function add() {
  update([...items.value, { segments: [textNode('')] }])
}

function remove(index: number) {
  update(items.value.filter((_, itemIndex) => itemIndex !== index))
}

function setSegments(index: number, segments: unknown[]) {
  const item = items.value[index]
  if (item) replace(index, { ...item, segments })
}

function addChild(index: number) {
  const item = items.value[index]
  if (!item) return
  const children = Array.isArray(item.children) ? item.children : []
  replace(index, { ...item, children: [...children, { segments: [textNode('')] }] })
}

function setChildren(index: number, children: ListItem[]) {
  const item = items.value[index]
  if (item) replace(index, { ...item, children })
}

function removeChildren(index: number) {
  const item = items.value[index]
  if (!item) return
  const { children: _children, ...rest } = item
  replace(index, rest)
}
</script>

<template>
  <div class="space-y-2" :class="depth > 0 ? 'border-l border-line pl-3' : ''">
    <div v-for="(item, index) in items" :key="index" class="admin-subpanel p-2">
      <div class="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span class="admin-section-label">{{ depth === 0 ? 'Elemento' : 'Subelemento' }} {{ index + 1 }}</span>
        <div class="flex flex-wrap items-center gap-0.5">
          <button type="button" class="admin-icon-btn" :disabled="index === 0" aria-label="Mover arriba" @click="move(index, -1)"><UiIcon name="arrow-up" :size="12" /></button>
          <button type="button" class="admin-icon-btn" :disabled="index === items.length - 1" aria-label="Mover abajo" @click="move(index, 1)"><UiIcon name="arrow-down" :size="12" /></button>
          <button v-if="depth < 2" type="button" class="admin-icon-btn" aria-label="Añadir subelemento" @click="addChild(index)"><UiIcon name="plus" :size="12" /></button>
          <button v-if="item.children" type="button" class="admin-icon-btn" aria-label="Quitar subelementos" @click="removeChildren(index)"><UiIcon name="rotate-ccw" :size="12" /></button>
          <button type="button" class="admin-icon-btn" :disabled="items.length === 1" aria-label="Eliminar elemento" @click="remove(index)"><UiIcon name="trash" :size="12" /></button>
        </div>
      </div>
      <AdminInlineEditor
        :model-value="(item.segments ?? []) as never"
        :footnote-ids="footnoteIds"
        :invalid="Boolean(errorFor(`${pathPrefix}.${index}.segments`))"
        :ariaLabel="`Texto del elemento ${index + 1}`"
        placeholder="Texto del elemento…"
        @update:model-value="setSegments(index, $event as unknown[])"
      />
      <p v-if="errorFor(`${pathPrefix}.${index}.segments`)" class="mt-1 text-[12px] text-danger">{{ errorFor(`${pathPrefix}.${index}.segments`) }}</p>
      <AdminListItemsEditor
        v-if="Array.isArray(item.children) && item.children.length"
        :items="(item.children as ListItem[])"
        :footnote-ids="footnoteIds"
        :error-for="errorFor"
        :path-prefix="`${pathPrefix}.${index}.children`"
        :depth="depth + 1"
        class="mt-2"
        @update:items="setChildren(index, $event)"
      />
    </div>
    <button v-if="items.length < 100" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="add">
      <UiIcon name="plus" :size="12" /> Añadir {{ depth === 0 ? 'elemento' : 'subelemento' }}
    </button>
  </div>
</template>
