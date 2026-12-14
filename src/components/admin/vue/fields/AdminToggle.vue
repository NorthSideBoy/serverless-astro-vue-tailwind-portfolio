<script setup lang="ts">
import { FwbToggle } from 'flowbite-vue'

defineProps<{
  modelValue: boolean
  label: string
  hint?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <div class="flex min-h-11 items-center">
    <FwbToggle
      :model-value="modelValue"
      :label="label"
      :disabled="disabled"
      role="switch"
      class="admin-flowbite-toggle"
      wrapper-class="admin-flowbite-toggle-group"
      label-class="text-ink text-[12.5px]"
      @update:model-value="emit('update:modelValue', $event)"
    >
      <template v-if="hint" #helper>
        <span class="text-[12px] leading-relaxed text-muted">{{ hint }}</span>
      </template>
    </FwbToggle>
  </div>
</template>
