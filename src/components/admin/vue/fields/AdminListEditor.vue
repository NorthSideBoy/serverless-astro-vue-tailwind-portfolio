<script setup lang="ts">
import AdminField from './AdminField.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  label: string
  modelValue: string[]
  hint?: string
  addLabel?: string
  placeholder?: string
  error?: string
  required?: boolean
  optional?: boolean
}>(), { hint: '', addLabel: 'Añadir elemento', placeholder: '', error: '', required: false, optional: false })

const emit = defineEmits<{ 'update:modelValue': [value: string[]] }>()

function update(next: string[]) {
  emit('update:modelValue', next)
}

function setValue(index: number, value: string) {
  const next = [...props.modelValue]
  next[index] = value
  update(next)
}

function add() {
  update([...props.modelValue, ''])
}

function remove(index: number) {
  update(props.modelValue.filter((_, itemIndex) => itemIndex !== index))
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= props.modelValue.length) return
  const next = [...props.modelValue]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  update(next)
}
</script>

<template>
  <AdminField :label="label" :hint="hint" :error="error" :required="required" :optional="optional" group>
    <div class="space-y-1.5">
      <div v-for="(item, index) in modelValue" :key="index" class="flex items-center gap-1.5">
        <span class="w-5 shrink-0 text-right font-mono text-[10px] text-muted">{{ String(index + 1).padStart(2, '0') }}</span>
        <input
          :value="item"
          :placeholder="placeholder"
          class="admin-control min-w-0 flex-1 text-[13px]"
          :class="error ? 'admin-control--invalid' : ''"
          @input="setValue(index, ($event.target as HTMLInputElement).value)"
        />
        <button type="button" class="admin-icon-btn" :disabled="index === 0" aria-label="Mover arriba" @click="move(index, -1)">
          <UiIcon name="arrow-up" :size="13" />
        </button>
        <button type="button" class="admin-icon-btn" :disabled="index === modelValue.length - 1" aria-label="Mover abajo" @click="move(index, 1)">
          <UiIcon name="arrow-down" :size="13" />
        </button>
        <button type="button" class="admin-icon-btn" aria-label="Eliminar elemento" @click="remove(index)">
          <UiIcon name="trash" :size="13" />
        </button>
      </div>
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm mt-1" @click="add">
        <UiIcon name="plus" :size="13" /> {{ addLabel }}
      </button>
    </div>
  </AdminField>
</template>
