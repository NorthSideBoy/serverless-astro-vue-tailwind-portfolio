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
    const groupId = asString(data.stackGroupId)
    return {
      id: row.id,
      label: asString(data.name) || row.id,
      group: groupId
        ? store.stackGroupsById.value.has(groupId) ? store.stackGroupName(groupId) : 'grupo no disponible'
        : data.type === 'concept' ? 'Concepto' : '',
    }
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
  <AdminField :label="label" :hint="hint" :error="error" :required="required" :optional="optional" group>
    <div v-if="modelValue.length" class="mb-2 flex flex-wrap gap-2">
      <div v-for="(item, index) in modelValue" :key="item.id" class="admin-chip-surface flex max-w-full items-center rounded border border-line pl-3">
        <span class="mr-2 min-w-0 break-words text-[13px] font-medium text-ink">{{ item.label || nameFor(item.id) }}</span>
        <button v-if="modelValue.length > 1" type="button" class="admin-icon-btn shrink-0" :disabled="index === 0" :aria-label="`Mover ${nameFor(item.id)} antes`" @click="move(index, -1)">
          <UiIcon name="arrow-up" :size="12" />
        </button>
        <button v-if="modelValue.length > 1" type="button" class="admin-icon-btn shrink-0" :disabled="index === modelValue.length - 1" :aria-label="`Mover ${nameFor(item.id)} después`" @click="move(index, 1)">
          <UiIcon name="arrow-down" :size="12" />
        </button>
        <button type="button" class="admin-icon-btn shrink-0" :aria-label="`Quitar ${nameFor(item.id)}`" @click="remove(item.id)">
          <UiIcon name="x" :size="12" />
        </button>
      </div>
    </div>
    <select
      class="admin-control w-full text-[13px]"
      :class="error ? 'admin-control--invalid' : ''"
      aria-label="Añadir tecnología o concepto"
      value=""
      @change="add(($event.target as HTMLSelectElement).value); ($event.target as HTMLSelectElement).value = ''"
    >
      <option value="">Añadir tecnología o concepto…</option>
      <option v-for="technology in available" :key="technology.id" :value="technology.id">{{ technology.label }}{{ technology.group ? ` · ${technology.group}` : '' }}</option>
    </select>
  </AdminField>
</template>
