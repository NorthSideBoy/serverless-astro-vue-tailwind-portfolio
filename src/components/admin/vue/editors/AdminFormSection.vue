<script setup lang="ts">
import { computed } from 'vue'
import { resolveFieldRequirement, type FieldRequirement } from '@/components/admin/lib/fieldContract'
import AdminRequirementBadge from '../fields/AdminRequirementBadge.vue'

const props = withDefaults(defineProps<{
  title: string
  hint?: string
  index: string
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
  <section class="border border-line bg-panel/10" :data-requirement="resolvedRequirement ?? undefined">
    <header class="flex flex-wrap items-baseline gap-x-3 gap-y-1 border-b border-line px-4 py-3">
      <span class="font-mono text-[10px] tracking-[0.12em] text-soft">{{ index }}</span>
      <h2 class="font-display text-[15px] font-semibold tracking-[-0.01em] text-ink">{{ title }}</h2>
      <AdminRequirementBadge
        v-if="resolvedRequirement"
        :requirement="resolvedRequirement"
        :detail="requirementDetail"
      />
      <p v-if="hint" class="basis-full text-[11.5px] leading-relaxed text-muted">{{ hint }}</p>
    </header>
    <div class="space-y-3 p-4"><slot /></div>
  </section>
</template>
