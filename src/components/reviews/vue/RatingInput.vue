<script setup lang="ts">
import { computed } from 'vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  label: string
  hint: string
  optionLabel: string
  name?: string
  invalid?: boolean
  errorMessage?: string
}>()

const model = defineModel<number | null>({ required: true })
const inputName = computed(() => props.name ?? 'review-rating')
const hintId = computed(() => `${inputName.value}-hint`)
const errorId = computed(() => `${inputName.value}-error`)
const describedBy = computed(() => {
  const ids = [hintId.value]
  if (props.errorMessage) ids.push(errorId.value)
  return ids.join(' ')
})
const optionText = (value: number) => props.optionLabel.replace('{n}', String(value))
</script>

<template>
  <fieldset :aria-describedby="describedBy">
    <legend class="type-meta mb-2 block font-mono font-medium uppercase tracking-[0.1em] text-muted">
      {{ props.label }}
    </legend>
    <p :id="hintId" class="type-support mb-2 leading-[1.6] text-muted">
      {{ props.hint }}
    </p>
    <div class="flex flex-wrap items-center gap-1.5">
      <label
        v-for="value in 5"
        :key="value"
        class="rating-option inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-line bg-panel/10 transition-colors hover:border-soft"
        :class="props.invalid ? 'border-danger' : ''"
      >
        <input
          class="sr-only"
          type="radio"
          :name="inputName"
          :value="value"
          :checked="model === value"
          :aria-label="optionText(value)"
          :aria-invalid="props.invalid ? 'true' : undefined"
          :aria-describedby="describedBy"
          @change="model = value"
        />
        <UiIcon
          name="star"
          :size="22"
          :class="model !== null && value <= model ? 'fill-current text-soft' : 'text-muted'"
        />
      </label>
    </div>
    <p
      v-if="props.errorMessage"
      :id="errorId"
      class="type-support mt-2 text-danger"
      role="alert"
    >
      {{ props.errorMessage }}
    </p>
  </fieldset>
</template>

<style scoped>
.rating-option:focus-within {
  border-color: var(--c-soft);
  outline: 2px solid var(--c-soft);
  outline-offset: 2px;
}
</style>
