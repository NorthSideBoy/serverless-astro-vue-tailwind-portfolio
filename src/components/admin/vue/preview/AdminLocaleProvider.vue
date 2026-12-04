<script setup lang="ts">
import { providePreferences } from '@/composables/usePreferences'
import type { Locale } from '@/data/content'

const props = defineProps<{ locale: Locale }>()
providePreferences(props.locale)
</script>

<template>
  <slot />
</template>
