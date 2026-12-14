<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { currentMonth } from '@/components/admin/lib/factories'
import AdminField from './AdminField.vue'
import AdminDatePicker from './AdminDatePicker.vue'
import AdminToggle from './AdminToggle.vue'

const props = withDefaults(defineProps<{
  unit: 'month' | 'year'
  startError: string
  endError: string
  ongoingLabel?: string
}>(), { ongoingLabel: '' })
const start = defineModel<string | number>('start', { required: true })
const end = defineModel<string | number | null>('end', { required: true })
const endPicker = ref<InstanceType<typeof AdminDatePicker> | null>(null)
const yearly = computed(() => props.unit === 'year')
const ongoing = computed(() => end.value == null)
const ongoingText = computed(() => props.ongoingLabel || (yearly.value ? 'En curso' : 'Trabajo aquí actualmente'))
const minDate = computed(() => yearly.value ? new Date(1900, 0, 1) : undefined)
const placeholder = computed(() => yearly.value ? 'Selecciona un año' : 'Selecciona un mes')
const endPlaceholder = computed(() => ongoing.value ? 'Sin fecha de fin' : placeholder.value)

function setStart(value: string | number | null) {
  start.value = value ?? ''
}

function setEnd(value: string | number | null) {
  end.value = value
}

async function setOngoing(value: boolean) {
  if (value) {
    end.value = null
    return
  }
  end.value = yearly.value ? new Date().getFullYear() : currentMonth()
  await nextTick()
  endPicker.value?.focus()
}
</script>

<template>
  <fieldset class="admin-period" data-field-label="Periodo">
    <legend class="sr-only">Periodo</legend>
    <div class="admin-period-dates">
      <AdminField label="Inicio" required :error="startError">
        <AdminDatePicker
          :model-value="start"
          :precision="unit"
          :invalid="Boolean(startError)"
          :min-date="minDate"
          :placeholder="placeholder"
          @update:model-value="setStart"
        />
      </AdminField>
      <AdminField label="Fin" optional :error="endError">
        <AdminDatePicker
          ref="endPicker"
          :model-value="end"
          :precision="unit"
          :disabled="ongoing"
          :invalid="Boolean(endError)"
          :min-date="minDate"
          :placeholder="endPlaceholder"
          nullable
          @update:model-value="setEnd"
        />
      </AdminField>
    </div>
    <AdminToggle
      class="admin-period-toggle"
      :model-value="ongoing"
      :label="ongoingText"
      @update:model-value="setOngoing"
    />
  </fieldset>
</template>
