<script setup lang="ts">
import AdminInlineEditor from './AdminInlineEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { textNode } from '@/components/admin/lib/blocks'

const props = withDefaults(defineProps<{
  items: { segments: unknown[]; children?: unknown[] }[]
  footnoteIds: string[]
  errorFor: (path: string) => string
  pathPrefix: string
  depth?: number
}>(), { depth: 0 })

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= props.items.length) return
  const [item] = props.items.splice(index, 1)
  props.items.splice(target, 0, item!)
}

function add() {
  props.items.push({ segments: [textNode('')] })
}

function remove(index: number) {
  props.items.splice(index, 1)
}

function addChild(item: { segments: unknown[]; children?: unknown[] }) {
  if (!Array.isArray(item.children)) item.children = []
  ;(item.children as { segments: unknown[] }[]).push({ segments: [textNode('')] })
}

function removeChildren(item: { children?: unknown[] }) {
  delete item.children
}
</script>

<template>
  <div class="space-y-2" :class="depth > 0 ? 'border-l border-line pl-3' : ''">
    <div v-for="(item, index) in items" :key="index" class="border border-line bg-page/35 p-2">
      <div class="mb-1.5 flex items-center justify-between gap-2">
        <span class="admin-section-label">{{ depth === 0 ? 'Elemento' : 'Sub-elemento' }} {{ String(index + 1).padStart(2, '0') }}</span>
        <div class="flex items-center gap-0.5">
          <button type="button" class="admin-icon-btn" :disabled="index === 0" aria-label="Mover arriba" @click="move(index, -1)"><UiIcon name="arrow-up" :size="12" /></button>
          <button type="button" class="admin-icon-btn" :disabled="index === items.length - 1" aria-label="Mover abajo" @click="move(index, 1)"><UiIcon name="arrow-down" :size="12" /></button>
          <button v-if="depth < 2" type="button" class="admin-icon-btn" aria-label="Añadir sub-elemento" @click="addChild(item)"><UiIcon name="plus" :size="12" /></button>
          <button v-if="item.children" type="button" class="admin-icon-btn" aria-label="Quitar sub-elementos" @click="removeChildren(item)"><UiIcon name="rotate-ccw" :size="12" /></button>
          <button type="button" class="admin-icon-btn" :disabled="items.length === 1" aria-label="Eliminar elemento" @click="remove(index)"><UiIcon name="trash" :size="12" /></button>
        </div>
      </div>
      <AdminInlineEditor
        :model-value="(item.segments ?? []) as never"
        :footnote-ids="footnoteIds"
        :invalid="Boolean(errorFor(`${pathPrefix}.${index}.segments`))"
        :aria-label="`Texto del elemento ${index + 1}`"
        placeholder="Texto del elemento…"
        @update:model-value="item.segments = $event"
      />
      <p v-if="errorFor(`${pathPrefix}.${index}.segments`)" class="mt-1 text-[11px] text-danger">{{ errorFor(`${pathPrefix}.${index}.segments`) }}</p>
      <AdminListItemsEditor
        v-if="Array.isArray(item.children) && item.children.length"
        :items="item.children as never"
        :footnote-ids="footnoteIds"
        :error-for="errorFor"
        :path-prefix="`${pathPrefix}.${index}.children`"
        :depth="depth + 1"
        class="mt-2"
      />
    </div>
    <button v-if="items.length < 100" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="add">
      <UiIcon name="plus" :size="12" /> Añadir {{ depth === 0 ? 'elemento' : 'sub-elemento' }}
    </button>
  </div>
</template>
