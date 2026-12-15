<script setup lang="ts">
import { computed } from 'vue'
import { FwbSpinner } from 'flowbite-vue'
import type { SpinnerColor, SpinnerSize } from 'flowbite-vue/components/FwbSpinner/types'

type SpinnerScale = 'xs' | 'sm' | 'md'
type SpinnerTone = 'default' | 'on-primary'

const props = withDefaults(defineProps<{
  size?: SpinnerScale
  tone?: SpinnerTone
}>(), {
  size: 'sm',
  tone: 'default',
})

const flowbiteSize = computed<SpinnerSize>(() => ({
  xs: '3',
  sm: '4',
  md: '6',
} as const)[props.size])

const flowbiteColor = 'var(--spinner-arc)' as SpinnerColor
</script>

<template>
  <span
    class="ui-spinner"
    :class="[`ui-spinner--${size}`, `ui-spinner--${tone}`]"
    aria-hidden="true"
  >
    <FwbSpinner
      :size="flowbiteSize"
      :color="flowbiteColor"
      class="ui-spinner__svg animate-spin"
    />
  </span>
</template>
