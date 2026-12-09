<script setup lang="ts">
import { computed } from 'vue'
import AdminField from './AdminField.vue'
import AdminRequirementBadge from './AdminRequirementBadge.vue'

const props = withDefaults(defineProps<{
  label: string
  startMonth: string
  endMonth: string | null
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
  'update:startMonth': [value: string]
  'update:endMonth': [value: string | null]
}>()

const current = computed(() => props.endMonth === null || props.endMonth === undefined)

function defaultEndMonth(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function setEndMonth(value: string) {
  emit('update:endMonth', value || null)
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
        <input type="month" class="admin-control w-full text-[13px]" :value="startMonth" :aria-invalid="Boolean(error)" @input="emit('update:startMonth', ($event.target as HTMLInputElement).value)" />
      </label>
      <label class="block">
        <span class="mb-1 flex flex-wrap items-baseline gap-x-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
          <span>Fin</span>
          <AdminRequirementBadge requirement="optional" />
        </span>
        <div v-if="current" class="admin-control flex items-center text-[13px] text-muted">Actualidad</div>
        <input
          v-else
          type="month"
          class="admin-control w-full text-[13px]"
          :value="endMonth ?? ''"
          :aria-invalid="Boolean(error)"
          @input="setEndMonth(($event.target as HTMLInputElement).value)"
        />
      </label>
    </div>
    <label class="mt-2 flex min-h-6 items-center gap-2.5 text-[12px] text-muted">
      <input type="checkbox" :checked="current" class="h-3.5 w-3.5 accent-[var(--c-action)]" @change="emit('update:endMonth', ($event.target as HTMLInputElement).checked ? null : defaultEndMonth())" />
      Actualidad / sin fecha de fin
    </label>
  </AdminField>
</template>
