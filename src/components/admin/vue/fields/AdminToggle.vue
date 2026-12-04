<script setup lang="ts">
const props = defineProps<{
  modelValue: boolean
  label: string
  hint?: string
  disabled?: boolean
}>()

const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>()
</script>

<template>
  <div class="flex items-start justify-between gap-4 border border-line bg-sunken/45 px-3.5 py-3">
    <div class="min-w-0">
      <p class="text-[12.5px] font-medium text-ink">{{ label }}</p>
      <p v-if="hint" class="mt-1 text-[11.5px] leading-relaxed text-muted">{{ hint }}</p>
    </div>
    <button
      type="button"
      role="switch"
      :aria-checked="modelValue"
      :aria-label="label"
      :disabled="disabled"
      class="relative mt-0.5 h-6 w-11 shrink-0 border transition-colors"
      :class="modelValue ? 'border-status/60 bg-status/15' : 'border-line-strong bg-page'"
      @click="emit('update:modelValue', !props.modelValue)"
    >
      <span
        class="absolute top-1/2 h-3.5 w-3.5 -translate-y-1/2 transition-all"
        :class="modelValue ? 'left-[calc(100%-1.1rem)] bg-status' : 'left-1 bg-muted'"
      />
    </button>
  </div>
</template>
