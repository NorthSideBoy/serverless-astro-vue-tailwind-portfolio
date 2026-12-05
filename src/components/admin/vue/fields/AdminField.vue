<script setup lang="ts">
import { computed } from 'vue'
import { resolveFieldRequirement, type FieldRequirement, type LocalizedLanguageRule } from '@/components/admin/lib/fieldContract'
import AdminRequirementBadge from './AdminRequirementBadge.vue'

const props = withDefaults(defineProps<{
  label: string
  hint?: string
  error?: string
  required?: boolean
  group?: boolean
  optional?: boolean
  requirement?: FieldRequirement
  requirementDetail?: string
  languages?: LocalizedLanguageRule
}>(), {
  hint: '',
  error: '',
  required: false,
  group: false,
  optional: false,
  requirement: undefined,
  requirementDetail: '',
  languages: undefined,
})

const resolvedRequirement = computed(() => resolveFieldRequirement(props))
</script>

<template>
  <component
    :is="group ? 'fieldset' : 'label'"
    class="block min-w-0"
    :data-invalid="error ? 'true' : undefined"
    :data-field-label="label"
    :data-requirement="resolvedRequirement ?? undefined"
    :data-requirement-detail="requirementDetail || undefined"
    :data-languages="group && resolvedRequirement && languages ? languages : undefined"
  >
    <component :is="group ? 'legend' : 'span'" class="mb-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[12px] font-medium text-ink">
      <span>{{ label }}</span>
      <AdminRequirementBadge
        v-if="resolvedRequirement"
        :requirement="resolvedRequirement"
        :detail="requirementDetail"
      />
    </component>
    <slot />
    <span v-if="hint" class="mt-1.5 block text-[11.5px] leading-relaxed text-muted">{{ hint }}</span>
    <span v-if="error" class="mt-1.5 block text-[11.5px] leading-relaxed text-danger" role="alert">{{ error }}</span>
  </component>
</template>
