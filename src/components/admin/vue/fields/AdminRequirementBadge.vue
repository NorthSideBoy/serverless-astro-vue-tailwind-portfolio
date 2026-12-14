<script setup lang="ts">
import type { FieldRequirement } from '@/components/admin/lib/fieldContract'

withDefaults(defineProps<{
  requirement: FieldRequirement
  detail?: string
}>(), { detail: '' })

</script>

<template>
  <span
    class="text-[12px] font-normal text-muted"
    data-requirement-badge
    aria-hidden="true"
  >
    <span v-if="requirement === 'required'" class="font-semibold text-soft" title="Obligatorio">*</span>
    <span v-if="requirement === 'optional'">(opcional)</span>
    <span v-if="detail"> {{ detail }}</span>
  </span>
</template>
