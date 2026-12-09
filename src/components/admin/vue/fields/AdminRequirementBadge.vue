<script setup lang="ts">
import { computed } from 'vue'
import { requirementLabel, type FieldRequirement } from '@/components/admin/lib/fieldContract'

const props = withDefaults(defineProps<{
  requirement: FieldRequirement
  detail?: string
}>(), { detail: '' })

const text = computed(() => [requirementLabel(props.requirement), props.detail].filter(Boolean).join(' · '))
</script>

<template>
  <span
    class="font-mono text-[10px] uppercase tracking-[0.1em]"
    :class="requirement === 'required' ? 'text-[color:var(--admin-icon-ink)]' : 'text-muted'"
    data-requirement-badge
    aria-hidden="true"
  >
    {{ text }}
  </span>
</template>
