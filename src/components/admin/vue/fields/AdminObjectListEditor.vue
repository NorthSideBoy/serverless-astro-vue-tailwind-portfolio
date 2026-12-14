<script setup lang="ts">
import { computed } from 'vue'
import type { SectionItemField } from '@/data/sections/definitions'
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import AdminListEditor from './AdminListEditor.vue'
import AdminInlineEditor from './AdminInlineEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  items: Record<string, any>[]
  fields: SectionItemField[]
  pathPrefix: string
  errorFor: (path: string) => string
  itemLabel?: string
  minItems?: number
  maxItems?: number
  fixed?: number
}>(), {
  itemLabel: 'Elemento',
  minItems: 0,
  maxItems: Number.MAX_SAFE_INTEGER,
  fixed: undefined,
})

const emit = defineEmits<{ 'update:items': [value: Record<string, any>[]] }>()

const lowerLimit = computed(() => props.fixed ?? props.minItems)
const upperLimit = computed(() => props.fixed ?? props.maxItems)
const canAdd = computed(() => props.items.length < upperLimit.value)
const canRemove = computed(() => props.items.length > lowerLimit.value)

function update(next: Record<string, any>[]) {
  emit('update:items', next)
}

function setField(index: number, key: string, value: unknown) {
  const next = props.items.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: value } : item)
  update(next)
}

function setStringList(index: number, key: string, value: string[]) {
  setField(index, key, value)
}

function add() {
  if (!canAdd.value) return
  const blank = Object.fromEntries(props.fields.map((field) => [
    field.key,
    field.type === 'string-list' ? [] : '',
  ]))
  update([...props.items, blank])
}

function remove(index: number) {
  if (!canRemove.value) return
  update(props.items.filter((_, itemIndex) => itemIndex !== index))
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= props.items.length) return
  const next = [...props.items]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  update(next)
}

function itemPath(index: number, key: string) {
  return `${props.pathPrefix}.${index}.${key}`
}

function stringItemError(index: number, key: string, itemIndex: number) {
  return props.errorFor(`${itemPath(index, key)}.${itemIndex}`)
}
</script>

<template>
  <div class="space-y-2">
    <fieldset v-for="(item, index) in items" :key="index" class="min-w-0 rounded-lg bg-page/35 p-3 outline -outline-offset-1 outline-line">
      <legend class="sr-only">
        {{ itemLabel }} {{ index + 1 }}
      </legend>
      <div class="mb-2 flex flex-wrap items-center justify-end gap-0.5">
        <span aria-hidden="true" class="mr-auto text-[13px] font-semibold text-ink">{{ itemLabel }} {{ index + 1 }}</span>
        <button type="button" class="admin-icon-btn" :disabled="index === 0" aria-label="Mover arriba" @click="move(index, -1)"><UiIcon name="arrow-up" :size="12" /></button>
        <button type="button" class="admin-icon-btn" :disabled="index === items.length - 1" aria-label="Mover abajo" @click="move(index, 1)"><UiIcon name="arrow-down" :size="12" /></button>
        <button v-if="!fixed" type="button" class="admin-icon-btn" :disabled="!canRemove" :aria-label="`Eliminar ${itemLabel} ${index + 1}`" @click="remove(index)"><UiIcon name="trash" :size="12" /></button>
      </div>
      <div :class="fields.length === 2 && fields.every(field => field.type === 'text') ? 'admin-pair' : 'space-y-3'">
        <template v-for="field in fields" :key="field.key">
          <AdminField
            v-if="field.type === 'text'"
            :label="field.label"
            :hint="field.hint"
            :error="errorFor(itemPath(index, field.key))"
            required
          >
            <AdminText
              :model-value="item[field.key] ?? ''"
              :maxlength="field.max"
              :invalid="Boolean(errorFor(itemPath(index, field.key)))"
              @update:model-value="setField(index, field.key, $event)"
            />
          </AdminField>

          <AdminField
            v-else-if="field.type === 'textarea'"
            :label="field.label"
            :hint="field.hint"
            :error="errorFor(itemPath(index, field.key))"
            required
          >
            <textarea
              :rows="3"
              :value="item[field.key] ?? ''"
              :maxlength="field.max"
              class="admin-control w-full text-[13px]"
              :class="errorFor(itemPath(index, field.key)) ? 'admin-control--invalid' : ''"
              @input="setField(index, field.key, ($event.target as HTMLTextAreaElement).value)"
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
              :model-value="Array.isArray(item[field.key]) ? item[field.key] : []"
              :aria-label="`${field.label} · ${itemLabel} ${index + 1}`"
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
            @update:model-value="setStringList(index, field.key, $event)"
          />
        </template>
      </div>
    </fieldset>

    <button v-if="canAdd" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="add">
      <UiIcon name="plus" :size="12" /> Añadir {{ itemLabel.toLowerCase() }}
    </button>
  </div>
</template>
