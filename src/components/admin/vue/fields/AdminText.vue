<script setup lang="ts">
import { computed } from 'vue'
import { FwbInput } from 'flowbite-vue'

const props = withDefaults(defineProps<{
  modelValue: string | number | null | undefined
  type?: 'text' | 'email' | 'number' | 'url'
  placeholder?: string
  mono?: boolean
  numeric?: boolean
  invalid?: boolean
  disabled?: boolean
  min?: number
  max?: number
  maxlength?: number
  step?: number
  autocomplete?: string
  inputmode?: 'text' | 'numeric' | 'decimal' | 'email' | 'url' | 'search'
  describedBy?: string
}>(), {
  type: 'text',
  placeholder: '',
  mono: false,
  numeric: false,
  invalid: false,
  disabled: false,
  min: undefined,
  max: undefined,
  maxlength: undefined,
  step: undefined,
  autocomplete: 'off',
  inputmode: 'text',
  describedBy: '',
})

const emit = defineEmits<{ 'update:modelValue': [value: string | number] }>()
const display = computed(() => props.modelValue === null || props.modelValue === undefined ? '' : String(props.modelValue))

function onInput(event: Event) {
  const raw = (event.target as HTMLInputElement).value
  emit('update:modelValue', props.numeric ? (raw === '' ? 0 : Number(raw)) : raw)
}
</script>

<template>
  <FwbInput
    :type="type"
    :model-value="display"
    :placeholder="placeholder"
    :disabled="disabled"
    :min="min"
    :max="max"
    :maxlength="maxlength"
    :step="step"
    :autocomplete="autocomplete"
    :inputmode="inputmode"
    :aria-describedby="describedBy || undefined"
    :validation-status="invalid ? 'error' : undefined"
    class="admin-flowbite-input w-full"
    :input-class="mono ? 'font-mono' : ''"
    @input="onInput"
  />
</template>
