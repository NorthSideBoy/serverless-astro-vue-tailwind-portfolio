<script setup lang="ts">
import { computed } from 'vue'
import { currentMonth } from '@/components/admin/lib/factories'
import AdminField from './AdminField.vue'

const props = defineProps<{
  unit: 'month' | 'year'
  startError: string
  endError: string
}>()
const start = defineModel<string | number>('start', { required: true })
const end = defineModel<string | number | null>('end', { required: true })
const yearly = computed(() => props.unit === 'year')
const attributes = computed(() => yearly.value
  ? { type: 'number', inputmode: 'numeric' as const, min: 1900 }
  : { type: 'month' })

function read(event: Event) {
  const value = (event.target as HTMLInputElement).value
  return yearly.value && value !== '' ? Number(value) : value
}

function finishEnd(event: FocusEvent) {
  if (end.value === '' && !(event.target as HTMLInputElement).validity.badInput) end.value = null
}

function toggleCurrent(event: Event) {
  end.value = (event.target as HTMLInputElement).checked
    ? null
    : yearly.value ? new Date().getFullYear() : currentMonth()
}
</script>

<template>
  <fieldset class="admin-inline-fields admin-period" data-field-label="Periodo">
    <legend class="sr-only">Periodo</legend>
    <AdminField label="Inicio" required :error="startError">
      <input v-bind="attributes" :value="start" class="admin-control w-full text-[13px]" @input="start = read($event)" />
    </AdminField>
    <AdminField v-if="end != null" label="Fin" optional :error="endError">
      <input v-bind="attributes" :value="end" class="admin-control w-full text-[13px]" @input="end = read($event)" @blur="finishEnd" />
    </AdminField>
    <label class="flex min-h-11 cursor-pointer items-center gap-2 text-[13px] text-ink">
      <input type="checkbox" :checked="end == null" class="size-4 accent-[var(--c-action)]" @change="toggleCurrent" />
      {{ yearly ? 'En curso' : 'Trabajo aquí actualmente' }}
    </label>
  </fieldset>
</template>
