<script setup lang="ts">
import { computed, nextTick, ref, toRaw, useTemplateRef, watch } from 'vue'
import { practiceIcons } from '@/data/schemas/siteSection'
import { selectedIndex } from '@/data/sections/presentation'
import { newSectionRow, preserveSelection, rowTitle, type SectionRow } from '@/components/admin/lib/sectionRows'
import { clonePlain } from '@/components/admin/lib/shared'
import type { SectionItemField } from '@/data/sections/definitions'
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import AdminListEditor from './AdminListEditor.vue'
import AdminInlineEditor from './AdminInlineEditor.vue'
import AdminTechPicker from './AdminTechPicker.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  items: SectionRow[]
  destination?: { label: string; full: boolean }
  name: string
  errors: Record<string, string[]>
  fields: SectionItemField[]
  pathPrefix: string
  errorFor: (path: string) => string
  itemLabel?: string
  minItems?: number
  maxItems?: number
}>(), {
  itemLabel: 'Elemento',
  minItems: 0,
  maxItems: Number.MAX_SAFE_INTEGER,
})

const emit = defineEmits<{
  'update:items': [items: SectionRow[]]
  transfer: [index: number]
}>()
const canAdd = computed(() => props.items.length < props.maxItems)
const canRemove = computed(() => props.items.length > props.minItems)
const hasFiniteMax = computed(() => props.maxItems !== Number.MAX_SAFE_INTEGER)
const root = useTemplateRef<HTMLElement>('root')
const selected = computed(() => props.name === 'primary' ? 0
  : props.name === 'stats' || props.name === 'areas' ? selectedIndex(props.items, props.name === 'areas' ? 2 : 1) : -1)
const expanded = ref(new Set<symbol>())
const keys = new WeakMap<object, symbol>()
function key(item: SectionRow) {
  const row = toRaw(item)
  if (!keys.has(row)) keys.set(row, Symbol())
  return keys.get(row)!
}

// Keep focus and expansion when replacing a row, without persisting UI state.
function replaceRow(item: SectionRow, changes: SectionRow) {
  const next = { ...item, ...changes }
  keys.set(next, key(item))
  return next
}

function editableRows() {
  const rows = props.items.map(item => replaceRow(item, {}))
  preserveSelection(props.name, rows)
  return rows
}
watch(() => props.errors, errors => {
  props.items.forEach((item, index) => {
    if (Object.keys(errors).some(path => path.startsWith(`${props.pathPrefix}.${index}.`))) expanded.value.add(key(item))
  })
}, { immediate: true })
function toggle(item: SectionRow) {
  if (!expanded.value.delete(key(item))) expanded.value.add(key(item))
}
function title(item: SectionRow, index: number) {
  return rowTitle(item) || `${props.itemLabel} ${index + 1}`
}
async function focus(index: number, edit = false) {
  await nextTick()
  const row = root.value?.querySelectorAll<HTMLElement>('[data-section-row]')[index]
  const control = row?.querySelector<HTMLElement>(edit ? 'input,textarea,[contenteditable]' : '[aria-expanded]')
  ;(control ?? root.value?.querySelector<HTMLElement>('[data-add]'))?.focus()
}

function setField(index: number, field: string, value: unknown) {
  const rows = [...props.items]
  rows[index] = replaceRow(rows[index]!, { [field]: value })
  emit('update:items', rows)
}

function add(source?: number) {
  if (!canAdd.value) return
  const rows = editableRows()
  const item = source === undefined ? newSectionRow(props.fields) : clonePlain(rows[source]!)
  delete item.selected
  rows.push(item)
  expanded.value.add(key(item))
  emit('update:items', rows)
  void focus(rows.length - 1, true)
}

function remove(index: number, transfer = false) {
  if (!canRemove.value || (transfer && (!props.destination || props.destination.full))) return
  expanded.value.delete(key(props.items[index]!))
  if (transfer) {
    emit('transfer', index)
  } else {
    const rows = editableRows()
    rows.splice(index, 1)
    emit('update:items', rows)
  }
  void focus(Math.min(index, props.items.length - 2))
}

function move(index: number, direction: number) {
  const target = index + direction
  if (target < 0 || target >= props.items.length) return
  const rows = editableRows()
  const [item] = rows.splice(index, 1)
  rows.splice(target, 0, item!)
  emit('update:items', rows)
  void focus(target)
}

function select(index: number) {
  if (props.name === 'primary') return move(index, -index)
  emit('update:items', props.items.map((row, i) => replaceRow(row, { selected: i === index })))
  void focus(index)
}

function itemPath(index: number, key: string) {
  return `${props.pathPrefix}.${index}.${key}`
}

function stringItemError(index: number, key: string, itemIndex: number) {
  return props.errorFor(`${itemPath(index, key)}.${itemIndex}`)
}
</script>

<template>
  <div ref="root" class="space-y-2">
    <p class="flex flex-wrap items-center gap-x-1.5 text-[12px] tabular-nums text-muted">
      <span>{{ items.length }}<template v-if="hasFiniteMax"> / {{ maxItems }}</template></span>
      <span v-if="minItems">· mínimo {{ minItems }}</span>
    </p>
    <fieldset v-for="(item, index) in items" :key="key(item)" data-section-row class="admin-subpanel min-w-0 p-3">
      <legend class="sr-only">
        {{ itemLabel }} {{ index + 1 }}
      </legend>
      <div class="flex flex-wrap items-center justify-end gap-1">
        <button type="button" class="mr-auto flex min-h-9 min-w-0 flex-1 basis-36 items-center gap-2 text-left text-[13px] font-semibold text-ink" :aria-expanded="expanded.has(key(item))" @click="toggle(item)">
          <UiIcon :name="expanded.has(key(item)) ? 'chevron-down' : 'chevron-right'" :size="14" class="shrink-0" />
          <span class="min-w-0 truncate">{{ title(item, index) }}</span>
          <span v-if="selected === index" class="text-soft">{{ name === 'areas' ? 'Inicial' : 'Destacado' }}</span>
        </button>
        <button type="button" class="admin-icon-btn" :disabled="index === 0" :aria-label="`Mover arriba: ${title(item,index)}`" @click="move(index, -1)"><UiIcon name="arrow-up" :size="14" /></button>
        <button type="button" class="admin-icon-btn" :disabled="index === items.length - 1" :aria-label="`Mover abajo: ${title(item,index)}`" @click="move(index, 1)"><UiIcon name="arrow-down" :size="14" /></button>
        <button type="button" class="admin-icon-btn" :disabled="!canRemove" :title="!canRemove ? `Mínimo requerido: ${minItems}` : undefined" :aria-label="`Eliminar: ${title(item,index)}`" @click="remove(index)"><UiIcon name="trash" :size="14" /></button>
      </div>
      <div v-if="expanded.has(key(item))" class="mt-3 space-y-3">
      <div class="flex flex-wrap gap-2">
        <button v-if="selected >= 0 && selected !== index" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="select(index)">{{ name === 'areas' ? 'Mostrar inicialmente' : 'Destacar' }}</button>
        <button v-if="canAdd" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="add(index)">Duplicar</button>
        <button v-if="destination" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="!canRemove || destination.full" @click="remove(index, true)">Mover a {{ destination.label }}</button>
        <p v-if="destination && (!canRemove || destination.full)" class="basis-full text-[13px] text-muted">
          {{ !canRemove ? 'Conserva al menos un servicio principal.' : 'El grupo de destino está completo.' }}
        </p>
      </div>
      <AdminField v-if="name === 'practices'" label="Icono">
        <select class="admin-control" :value="item.icon ?? practiceIcons[index]" @change="setField(index, 'icon', ($event.target as HTMLSelectElement).value)">
          <option v-for="(icon, i) in practiceIcons" :key="icon" :value="icon">{{ ['Escudo', 'Conector', 'Verificación', 'Capas', 'Código', 'Enlace'][i] }}</option>
        </select>
      </AdminField>
      <div :class="fields.length === 2 && fields.every(field => field.type === 'text') ? 'admin-pair' : 'space-y-3'">
        <template v-for="field in fields" :key="field.key">
          <AdminField
            v-if="field.type === 'text'"
            :label="field.label"
            :hint="field.hint"
            :error="errorFor(itemPath(index, field.key))"
            :required="!field.optional"
            :optional="field.optional"
          >
            <AdminText
              :model-value="item[field.key] ?? ''"
              :maxlength="field.max"
              :invalid="Boolean(errorFor(itemPath(index, field.key)))"
              @update:model-value="setField(index, field.key, $event)"
            />
          </AdminField>

          <AdminField
            v-else-if="field.type === 'rich-text'"
            group
            :label="field.label"
            :hint="field.hint"
            :error="errorFor(itemPath(index, field.key))"
            required
          >
            <AdminInlineEditor
              :max="field.max"
              :model-value="Array.isArray(item[field.key]) ? item[field.key] : []"
              :ariaLabel="`${field.label} · ${itemLabel} ${index + 1}`"
              :invalid="Boolean(errorFor(itemPath(index, field.key)))"
              :footnote-ids="[]"
              @update:model-value="setField(index, field.key, $event)"
            />
          </AdminField>

          <AdminListEditor
            v-else-if="field.type === 'string-list'"
            :label="field.label"
            :optional="!field.minItems"
            :required="Boolean(field.minItems)"
            :min-items="field.minItems"
            :error="errorFor(itemPath(index, field.key))"
            :hint="field.hint"
            :model-value="Array.isArray(item[field.key]) ? item[field.key] : []"
            :max-length="field.max"
            :max-items="field.maxItems ?? Number.MAX_SAFE_INTEGER"
            :item-error="(itemIndex) => stringItemError(index, field.key, itemIndex)"
            add-label="Añadir etiqueta"
            @update:model-value="setField(index, field.key, $event)"
          />

          <AdminTechPicker
            v-else-if="field.type === 'tech'"
            :label="field.label"
            :hint="field.hint"
            :error="errorFor(itemPath(index, field.key))"
            optional
            :model-value="Array.isArray(item[field.key]) ? item[field.key] : []"
            @update:model-value="setField(index, field.key, $event)"
          />
        </template>
      </div>
      </div>
    </fieldset>

    <button v-if="canAdd" data-add type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="add()">
      <UiIcon name="plus" :size="12" /> Añadir {{ itemLabel.toLowerCase() }}
    </button>
  </div>
</template>
