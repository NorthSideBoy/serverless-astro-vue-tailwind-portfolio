<script setup lang="ts">
import { computed, nextTick, useId, useTemplateRef } from 'vue'
import AdminField from './AdminField.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  label: string
  controlLabel?: string
  modelValue: string[]
  hint?: string
  addLabel?: string
  placeholder?: string
  error?: string
  required?: boolean
  optional?: boolean
  hideLabel?: boolean
  multiline?: boolean
  rows?: number
  maxLength?: number
  minItems?: number
  maxItems?: number
  itemError?: (index: number) => string
}>(), {
  hint: '',
  addLabel: 'Añadir elemento',
  placeholder: '',
  error: '',
  required: false,
  optional: false,
  hideLabel: false,
  multiline: false,
  rows: 3,
  maxLength: undefined,
  minItems: 0,
  maxItems: Number.MAX_SAFE_INTEGER,
  itemError: () => '',
})

const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()
const baseId = useId()
const items = useTemplateRef<HTMLElement>('items')
const hasFiniteMax = computed(() => props.maxItems !== Number.MAX_SAFE_INTEGER)

function focusItem(index: number) {
  void nextTick(() => {
    const rows = items.value?.querySelectorAll<HTMLElement>('.admin-item')
    const target = rows?.[index]?.querySelector<HTMLElement>('input, textarea')
      ?? items.value?.querySelector<HTMLElement>('.admin-btn')
    target?.focus()
  })
}

function update(next: string[]) {
  emit('update:modelValue', next)
}

function setValue(index: number, value: string) {
  const next = [...props.modelValue]
  next[index] = value
  update(next)
}

function add() {
  if (props.modelValue.length >= props.maxItems) return
  update([...props.modelValue, ''])
  focusItem(props.modelValue.length)
}

function remove(index: number) {
  if (props.modelValue.length <= props.minItems) return
  update(props.modelValue.filter((_, itemIndex) => itemIndex !== index))
  focusItem(Math.min(index, props.modelValue.length - 2))
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= props.modelValue.length) return
  const next = [...props.modelValue]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  update(next)
  focusItem(target)
}
</script>

<template>
  <AdminField :label="label" :hint="hint" :error="error" :required="required" :optional="optional" :hide-label="hideLabel" group>
    <div ref="items" class="admin-items space-y-1.5">
      <p v-if="hasFiniteMax || minItems > 0" class="text-[12px] tabular-nums text-muted">
        {{ modelValue.length }}<template v-if="hasFiniteMax"> / {{ maxItems }}</template><template v-if="minItems"> · mínimo {{ minItems }}</template>
      </p>
      <div v-for="(item, index) in modelValue" :key="index" class="space-y-1">
        <div class="admin-item">
          <span class="w-5 shrink-0 pt-2 text-right font-mono text-[10px] text-muted">{{ String(index + 1).padStart(2, '0') }}</span>
          <textarea
            v-if="multiline"
            :rows="rows"
            :value="item"
            :placeholder="placeholder"
            :aria-label="`${controlLabel || label} ${index + 1}`"
            :aria-invalid="itemError(index) ? 'true' : undefined"
            :aria-describedby="itemError(index) ? `${baseId}-${index}-error` : undefined"
            class="admin-control min-w-0 flex-1 text-[13px]"
            :class="itemError(index) ? 'admin-control--invalid' : ''"
            :maxlength="maxLength"
            @input="setValue(index, ($event.target as HTMLTextAreaElement).value)"
          />
          <input
            v-else
            :value="item"
            :placeholder="placeholder"
            :aria-label="`${controlLabel || label} ${index + 1}`"
            :aria-invalid="itemError(index) ? 'true' : undefined"
            :aria-describedby="itemError(index) ? `${baseId}-${index}-error` : undefined"
            class="admin-control min-w-0 flex-1 text-[13px]"
            :class="itemError(index) ? 'admin-control--invalid' : ''"
            :maxlength="maxLength"
            @input="setValue(index, ($event.target as HTMLInputElement).value)"
          />
          <button type="button" class="admin-icon-btn" :disabled="index === 0" :aria-label="`Mover arriba: ${label} ${index + 1}`" @click="move(index, -1)">
            <UiIcon name="arrow-up" :size="13" />
          </button>
          <button type="button" class="admin-icon-btn" :disabled="index === modelValue.length - 1" :aria-label="`Mover abajo: ${label} ${index + 1}`" @click="move(index, 1)">
            <UiIcon name="arrow-down" :size="13" />
          </button>
          <button type="button" class="admin-icon-btn" :disabled="modelValue.length <= minItems" :title="modelValue.length <= minItems ? `Mínimo requerido: ${minItems}` : undefined" :aria-label="`Eliminar: ${label} ${index + 1}`" @click="remove(index)">
            <UiIcon name="trash" :size="13" />
          </button>
        </div>
        <p v-if="itemError(index)" :id="`${baseId}-${index}-error`" class="pl-6 text-[12px] text-danger">{{ itemError(index) }}</p>
      </div>
      <button v-if="modelValue.length < maxItems" type="button" class="admin-btn admin-btn--ghost admin-btn--sm mt-1" @click="add">
        <UiIcon name="plus" :size="13" /> {{ addLabel }}
      </button>
    </div>
  </AdminField>
</template>

<style scoped>
.admin-items { container: items / inline-size; }
.admin-item {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) repeat(3, auto);
  align-items: start;
  gap: .375rem;
}
@container items (width < 26rem) {
  .admin-item {
    grid-template-columns: auto minmax(0, 1fr) repeat(3, auto);
    grid-template-areas:
      'input input input input input'
      'index . up down remove';
    align-items: center;
    gap: .35rem .2rem;
    border: 1px solid var(--c-line);
    background-color: color-mix(in srgb, var(--c-page) 35%, transparent);
    padding: .35rem .25rem .2rem .4rem;
  }
  .admin-item > span:first-child {
    grid-area: index;
    padding-top: 0;
    text-align: left;
  }
  .admin-item > :is(input, textarea) {
    grid-area: input;
    width: 100%;
  }
  .admin-item > button:nth-of-type(1) { grid-area: up; }
  .admin-item > button:nth-of-type(2) { grid-area: down; }
  .admin-item > button:nth-of-type(3) { grid-area: remove; }
}
</style>
