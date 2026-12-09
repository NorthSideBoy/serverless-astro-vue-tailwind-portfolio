<script setup lang="ts">
import { computed } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { asRecord, asString } from '@/components/admin/lib/shared'
import AdminField from './AdminField.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  label: string
  modelValue: { id: string; label?: string }[]
  hint?: string
  error?: string
  required?: boolean
  optional?: boolean
}>(), { hint: '', error: '', required: false, optional: false })

const emit = defineEmits<{ 'update:modelValue': [value: { id: string; label?: string }[]] }>()
const store = useAdminStore()

const selectedIds = computed(() => props.modelValue.map((item) => item.id))
const available = computed(() => store.records.technologies
  .filter((row) => !selectedIds.value.includes(row.id))
  .map((row) => {
    const data = asRecord(row.data)
    return { id: row.id, label: asString(data.name) || row.id, group: asString(data.stackGroupId) }
  })
  .sort((a, b) => a.label.localeCompare(b.label, 'es')))

function nameFor(id: string): string {
  return store.technologyName(id)
}

function add(id: string) {
  if (!id || selectedIds.value.includes(id)) return
  emit('update:modelValue', [...props.modelValue, { id }])
}

function remove(id: string) {
  emit('update:modelValue', props.modelValue.filter((item) => item.id !== id))
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= props.modelValue.length) return
  const next = [...props.modelValue]
  const [item] = next.splice(index, 1)
  next.splice(target, 0, item!)
  emit('update:modelValue', next)
}
</script>

<template>
  <AdminField :label="label" :hint="hint || 'El orden define cómo aparecen las etiquetas en la ficha.'" :error="error" :required="required" :optional="optional" group>
    <div class="mb-2 space-y-1.5">
      <div v-for="(item, index) in modelValue" :key="item.id" class="flex items-center gap-1.5 border border-line bg-page/45 px-2 py-1.5">
        <span class="w-5 text-right font-mono text-[10px] text-muted">{{ String(index + 1).padStart(2, '0') }}</span>
        <span class="min-w-0 flex-1 truncate text-[12.5px] text-ink">{{ item.label || nameFor(item.id) }}</span>
        <span class="font-mono text-[10px] uppercase tracking-[0.06em] text-muted">{{ item.id }}</span>
        <button type="button" class="admin-icon-btn" :disabled="index === 0" aria-label="Mover arriba" @click="move(index, -1)">
          <UiIcon name="arrow-up" :size="12" />
        </button>
        <button type="button" class="admin-icon-btn" :disabled="index === modelValue.length - 1" aria-label="Mover abajo" @click="move(index, 1)">
          <UiIcon name="arrow-down" :size="12" />
        </button>
        <button type="button" class="admin-icon-btn" aria-label="Quitar tecnología" @click="remove(item.id)">
          <UiIcon name="x" :size="12" />
        </button>
      </div>
    </div>
    <select
      class="admin-control w-full text-[13px]"
      :class="error ? 'admin-control--invalid' : ''"
      aria-label="Añadir tecnología"
      value=""
      @change="add(($event.target as HTMLSelectElement).value); ($event.target as HTMLSelectElement).value = ''"
    >
      <option value="">Añadir tecnología…</option>
      <option v-for="technology in available" :key="technology.id" :value="technology.id">{{ technology.label }}{{ technology.group ? ` · ${technology.group}` : '' }}</option>
    </select>
  </AdminField>
</template>
