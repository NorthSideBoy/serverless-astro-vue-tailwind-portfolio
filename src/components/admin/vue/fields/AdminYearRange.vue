<script setup lang="ts">
import { computed } from 'vue'
import AdminField from './AdminField.vue'
import AdminRequirementBadge from './AdminRequirementBadge.vue'

const props = withDefaults(defineProps<{
  label: string
  startYear: number
  endYear: number | null
  hint?: string
  error?: string
  required?: boolean
  requirementDetail?: string
}>(), {
  hint: '',
  error: '',
  required: false,
  requirementDetail: 'inicio obligatorio; fin opcional',
})

const emit = defineEmits<{
  'update:startYear': [value: number]
  'update:endYear': [value: number | null]
}>()

const current = computed(() => props.endYear === null)

function setEndYear(value: string) {
  emit('update:endYear', value ? Number(value) : null)
}
</script>

<template>
  <AdminField :label="label" :hint="hint" :error="error" :required="required" :requirement-detail="requirementDetail" group>
    <div class="grid gap-2 sm:grid-cols-2">
      <label class="block">
        <span class="mb-1 flex flex-wrap items-baseline gap-x-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          <span>Inicio</span>
          <AdminRequirementBadge v-if="required" requirement="required" />
        </span>
        <input type="number" min="1900" max="2100" class="admin-control w-full text-[13px]" :value="startYear" :aria-invalid="Boolean(error)" @input="emit('update:startYear', Number(($event.target as HTMLInputElement).value))" />
      </label>
      <label class="block">
        <span class="mb-1 flex flex-wrap items-baseline gap-x-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          <span>Fin</span>
          <AdminRequirementBadge requirement="optional" />
        </span>
        <div v-if="current" class="admin-control flex items-center text-[13px] text-muted">En curso</div>
        <input
          v-else
          type="number"
          min="1900"
          max="2100"
          class="admin-control w-full text-[13px]"
          :value="endYear ?? ''"
          :aria-invalid="Boolean(error)"
          @input="setEndYear(($event.target as HTMLInputElement).value)"
        />
      </label>
    </div>
    <label class="mt-2 flex min-h-6 items-center gap-2.5 text-[12px] text-muted">
      <input type="checkbox" :checked="current" class="h-3.5 w-3.5 accent-[var(--c-action)]" @change="emit('update:endYear', ($event.target as HTMLInputElement).checked ? null : new Date().getFullYear())" />
      En curso
    </label>
  </AdminField>
</template>
