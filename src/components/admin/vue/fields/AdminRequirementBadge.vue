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
    class="font-mono text-[9.5px] uppercase tracking-[0.1em]"
    :class="requirement === 'required' ? 'text-icon' : 'text-muted'"
    data-requirement-badge
  >
    {{ text }}
  </span>
</template>
