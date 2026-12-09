<script setup lang="ts">
withDefaults(defineProps<{
  modelValue: string | null | undefined
  options: { value: string; label: string }[]
  placeholder?: string
  invalid?: boolean
  disabled?: boolean
  mono?: boolean
  ariaLabel?: string
}>(), { placeholder: '', invalid: false, disabled: false, mono: false, ariaLabel: '' })

const emit = defineEmits<{ 'update:modelValue': [value: string] }>()
</script>

<template>
  <select
    :value="modelValue ?? ''"
    :disabled="disabled"
    :aria-label="ariaLabel || undefined"
    :aria-invalid="invalid ? 'true' : undefined"
    class="admin-control w-full appearance-none"
    :class="[mono ? 'font-mono text-[12px]' : 'text-[13px]', invalid ? 'admin-control--invalid' : '']"
    @change="emit('update:modelValue', ($event.target as HTMLSelectElement).value)"
  >
    <option v-if="placeholder" value="" disabled>{{ placeholder }}</option>
    <option v-for="option in options" :key="option.value" :value="option.value">{{ option.label }}</option>
  </select>
</template>
