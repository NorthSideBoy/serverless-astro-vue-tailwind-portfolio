<script setup lang="ts">
import { computed } from 'vue'
import AdminField from './AdminField.vue'
import AdminMediaField from './AdminMediaField.vue'
import AdminText from './AdminText.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  block: Record<string, any>
  errorFor: (path: string) => string
  pathPrefix: string
}>()

const items = computed(() => Array.isArray(props.block.items) ? props.block.items : [])
// A row's input owns an in-flight upload. Never reuse it for a different row
// when an earlier gallery image is removed.
const keys = new WeakMap<object, string>()
const keyedItems = computed(() => items.value.map((item: Record<string, any>) => {
  if (!keys.has(item)) keys.set(item, crypto.randomUUID())
  return { item, key: keys.get(item)! }
}))

function add() {
  if (!Array.isArray(props.block.items)) props.block.items = []
  props.block.items.push({ src: '', alt: '' })
}

function remove(index: number) {
  if (!Array.isArray(props.block.items) || props.block.items.length <= 2) return
  props.block.items.splice(index, 1)
}
</script>

<template>
  <div class="space-y-3">
    <AdminField label="Columnas" optional>
      <select v-model.number="block.columns" class="admin-control w-full text-[13px]">
        <option :value="2">2 columnas</option>
        <option :value="3">3 columnas</option>
      </select>
    </AdminField>
    <AdminField label="Pie de galería" optional>
      <input :value="block.caption ?? ''" class="admin-control w-full text-[13px]" placeholder="Descripción de la galería" @input="block.caption = ($event.target as HTMLInputElement).value || undefined" />
    </AdminField>
    <div class="space-y-3">
      <div v-for="(entry, index) in keyedItems" :key="entry.key" class="border border-line bg-page/35 p-3">
        <div class="mb-2 flex items-center justify-between gap-2">
          <span class="admin-section-label">Imagen {{ String(index + 1).padStart(2, '0') }}</span>
          <button type="button" class="admin-icon-btn" :disabled="items.length <= 2" aria-label="Eliminar imagen" @click="remove(index)"><UiIcon name="trash" :size="12" /></button>
        </div>
        <div class="grid gap-2 md:grid-cols-2">
          <AdminMediaField label="Fuente" scope="articles" :model-value="entry.item.src" required :error="errorFor(`${pathPrefix}.items.${index}.src`)" @update:model-value="entry.item.src = String($event)" @uploaded="entry.item.width = $event.width; entry.item.height = $event.height" />
          <AdminMediaField label="Fuente oscura" scope="articles" optional :model-value="entry.item.darkSrc ?? ''" :error="errorFor(`${pathPrefix}.items.${index}.darkSrc`)" @update:model-value="entry.item.darkSrc = String($event) || undefined" />
        </div>
        <div class="mt-2 grid gap-2 md:grid-cols-2">
          <AdminField label="Texto alternativo" required :error="errorFor(`${pathPrefix}.items.${index}.alt`)">
            <AdminText :model-value="entry.item.alt" @update:model-value="entry.item.alt = String($event)" />
          </AdminField>
          <AdminField label="Pie" optional>
            <AdminText :model-value="entry.item.caption ?? ''" @update:model-value="entry.item.caption = String($event) || undefined" />
          </AdminField>
        </div>
        <div class="mt-2 grid gap-2 md:grid-cols-3">
          <AdminField label="Crédito" optional><AdminText :model-value="entry.item.credit ?? ''" @update:model-value="entry.item.credit = String($event) || undefined" /></AdminField>
          <AdminField label="Ancho" optional><AdminText :model-value="entry.item.width ?? ''" numeric type="number" @update:model-value="entry.item.width = Number($event) || undefined" /></AdminField>
          <AdminField label="Alto" optional><AdminText :model-value="entry.item.height ?? ''" numeric type="number" @update:model-value="entry.item.height = Number($event) || undefined" /></AdminField>
        </div>
      </div>
    </div>
    <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="items.length >= 12" @click="add"><UiIcon name="plus" :size="12" /> Añadir imagen</button>
  </div>
</template>
