<script setup lang="ts">
import { computed } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import type { CollectionName } from '@/data/schemas/registry'
import { asRecord, asString } from '@/components/admin/lib/shared'
import { recordHeading } from '@/components/admin/lib/factories'
import { relationOptions } from '@/components/admin/lib/taxonomy'
import AdminField from './AdminField.vue'
import AdminSelect from './AdminSelect.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  label: string
  collection: Extract<CollectionName, 'experience' | 'projects' | 'stackGroups'>
  modelValue: string[] | string | null
  single?: boolean
  hint?: string
  error?: string
  required?: boolean
  optional?: boolean
  placeholder?: string
  max?: number
}>(), {
  single: false,
  hint: '',
  error: '',
  required: false,
  optional: false,
  placeholder: 'Selecciona un registro',
  max: Number.POSITIVE_INFINITY,
})

const emit = defineEmits<{ 'update:modelValue': [value: string[] | string | null] }>()
const store = useAdminStore()

const options = computed(() => relationOptions(props.collection, store.records[props.collection]))

const missingSelection = computed(() =>
  props.single && store.states[props.collection].status === 'ready' && typeof props.modelValue === 'string' && props.modelValue && !options.value.some((option) => option.value === props.modelValue)
    ? props.modelValue
    : '')
const singleOptions = computed(() => [
  { value: '', label: props.collection === 'stackGroups' ? 'Sin grupo' : 'Sin relación' },
  ...options.value,
  ...(missingSelection.value ? [{ value: missingSelection.value, label: 'Grupo no disponible — elige otro o deja sin grupo' }] : []),
])

const selectedIds = computed<string[]>(() => {
  if (Array.isArray(props.modelValue)) return props.modelValue
  return props.modelValue ? [props.modelValue] : []
})

function exists(id: string): boolean {
  return options.value.some((option) => option.value === id)
}

function setSingle(value: string) {
  emit('update:modelValue', value || null)
}

function add(value: string) {
  if (!value || selectedIds.value.includes(value)) return
  emit('update:modelValue', [...selectedIds.value, value])
}

function remove(id: string) {
  emit('update:modelValue', selectedIds.value.filter((item) => item !== id))
}

const available = computed(() => options.value.filter((option) => !selectedIds.value.includes(option.value)))
const limitReached = computed(() => selectedIds.value.length >= props.max)

function baseFor(id: string): string {
  const row = store.records[props.collection].find((entry) => entry.id === id)
  return row ? recordHeading(props.collection, asRecord(row.data)) || id : `${id} (no encontrada)`
}

function titleFor(id: string): string {
  if (props.collection === 'stackGroups') {
    return exists(id) ? store.stackGroupName(id) : `${id} (no encontrado)`
  }
  return baseFor(id)
}
const subtitleFor = (id: string) => {
  const row = store.records[props.collection].find((entry) => entry.id === id)
  if (!row) return ''
  const data = asRecord(row.data)
  if (props.collection === 'projects') return asString(data.id)
  if (props.collection === 'experience') return asString(data.role)
  return ''
}
</script>

<template>
  <AdminField :label="label" :hint="hint" :error="error" :required="required" :optional="optional" group>
    <template v-if="single">
      <AdminSelect
        :model-value="typeof modelValue === 'string' ? modelValue : ''"
        :options="singleOptions"
        placeholder=""
        :invalid="Boolean(error)"
        :aria-label="label"
        @update:model-value="setSingle"
      />
      <p v-if="missingSelection" class="mt-2 text-[12px] leading-relaxed text-danger" role="alert">
        Grupo no disponible. Elige otro o selecciona «Sin grupo».
      </p>
      <p v-else-if="collection === 'stackGroups' && store.states.stackGroups.status === 'ready' && !options.length" class="mt-2 text-[12px] leading-relaxed text-muted" role="status">
        Aún no hay grupos.
      </p>
      <p v-else-if="collection === 'stackGroups' && store.states.stackGroups.status === 'error'" class="mt-2 text-[12px] leading-relaxed text-danger" role="alert">
        No se pudieron cargar los grupos. Vuelve a cargar el panel antes de guardar.
      </p>
    </template>
    <template v-else>
      <div v-if="selectedIds.length" class="mb-2 flex flex-wrap gap-1.5">
        <span
          v-for="id in selectedIds"
          :key="id"
          class="admin-chip-surface inline-flex max-w-full items-center gap-1.5 rounded border px-2 py-1 text-[12px] text-ink"
          :class="exists(id) ? 'border-line-strong' : 'border-danger/45 text-danger'"
        >
          <span class="min-w-0 truncate">{{ titleFor(id) }}</span>
          <span v-if="subtitleFor(id)" class="max-w-[9rem] shrink-0 truncate font-mono text-[10px] uppercase tracking-[0.06em] text-muted">{{ subtitleFor(id) }}</span>
          <button type="button" class="grid size-8 shrink-0 place-items-center text-muted transition hover:text-danger" :aria-label="`Quitar ${titleFor(id)}`" @click="remove(id)">
            <UiIcon name="x" :size="11" />
          </button>
        </span>
      </div>
      <select
        v-if="available.length && !limitReached"
        class="admin-control w-full max-w-sm text-[13px]"
        :class="error ? 'admin-control--invalid' : ''"
        :aria-label="`Añadir ${label.toLowerCase()}`"
        :aria-invalid="error ? 'true' : undefined"
        value=""
        @change="add(($event.target as HTMLSelectElement).value); ($event.target as HTMLSelectElement).value = ''"
      >
        <option value="">Añadir relación…</option>
        <option v-for="option in available" :key="option.value" :value="option.value">{{ option.label }}</option>
      </select>
      <p v-else-if="limitReached" class="text-[12px] text-muted">Has alcanzado el máximo de relaciones.</p>
      <p v-else class="text-[12px] text-muted">No quedan registros disponibles.</p>
    </template>
  </AdminField>
</template>
