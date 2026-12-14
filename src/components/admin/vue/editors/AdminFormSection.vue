<script setup lang="ts">
import { computed } from 'vue'
import { resolveFieldRequirement, type FieldRequirement } from '@/components/admin/lib/fieldContract'
import AdminRequirementBadge from '../fields/AdminRequirementBadge.vue'
import AdminPanel from '../ui/AdminPanel.vue'

const props = withDefaults(defineProps<{
  title: string
  hint?: string
  optional?: boolean
  requirement?: FieldRequirement
  requirementDetail?: string
}>(), {
  hint: '',
  optional: false,
  requirement: undefined,
  requirementDetail: '',
})

const resolvedRequirement = computed(() => resolveFieldRequirement(props))
</script>

<template>
  <AdminPanel class="admin-form-section" :description="hint" :data-requirement="resolvedRequirement ?? undefined" flush>
    <template #heading>
      <div class="flex flex-wrap items-baseline gap-x-2 gap-y-1">
        <h3 class="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">{{ title }}</h3>
        <AdminRequirementBadge
          v-if="resolvedRequirement"
          :requirement="resolvedRequirement"
          :detail="requirementDetail"
        />
      </div>
    </template>
    <div class="admin-form-fields"><slot /></div>
  </AdminPanel>
</template>
