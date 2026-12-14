<script setup lang="ts">
import { computed } from 'vue'
import { FwbSelect } from 'flowbite-vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  modelValue: string | null | undefined
  options: { value: string; label: string }[]
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  mono?: boolean
  ariaLabel?: string
}>(), { placeholder: '', invalid: false, disabled: false, mono: false, ariaLabel: '' })

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
const emptyOption = computed(() => props.options.find((option) => option.value === ''))
const choices = computed(() => props.options.filter((option) => option.value !== '').map(({ value, label }) => ({ value, name: label })))
</script>

<template>
  <FwbSelect
    :model-value="modelValue ?? ''"
    :options="choices"
    :placeholder="placeholder || emptyOption?.label || 'Selecciona una opción'"
    :clearable="Boolean(emptyOption)"
    :disabled="disabled"
    :aria-label="ariaLabel || undefined"
    :validation-status="invalid ? 'error' : undefined"
    class="admin-flowbite-select w-full"
    :class="mono ? 'font-mono' : ''"
    @update:model-value="emit('update:modelValue', $event)"
  >
    <template #chevron>
      <UiIcon name="chevron-down" :size="14" class="text-[color:var(--admin-icon-ink)]" />
    </template>
  </FwbSelect>
</template>
