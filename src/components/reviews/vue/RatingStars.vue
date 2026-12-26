<script setup lang="ts">
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(
  defineProps<{
    rating: number
    label: string
    size?: number
  }>(),
  { size: 14 },
)
</script>

<template>
  <span
    class="inline-flex items-center gap-0.5"
    role="img"
    :aria-label="props.label"
    :data-rating="props.rating"
  >
    <UiIcon
      v-for="value in 5"
      :key="value"
      name="star"
      :size="props.size"
      :class="value <= props.rating ? 'fill-current text-soft' : 'text-line-strong'"
    />
  </span>
</template>
