<script setup lang="ts">
import { computed } from 'vue'
import type { ArticleCover } from '@/data/schemas/article'
import {
  articleCoverAlt,
  articleCoverSrc,
} from '@/data/articleUtils'
import { coverAspectStyle } from '@/data/imageAspect'
import { imageFitClass } from '@/data/imageFit'
import { imageFocusStyle } from '@/data/imageFocus'
import { hasThemeVariant } from '@/data/themeMedia'

const props = withDefaults(defineProps<{
  cover: ArticleCover
  lang: 'es' | 'en'
  loading?: 'lazy' | 'eager'
  hover?: boolean
}>(), { loading: 'lazy', hover: false })

const hasVariant = computed(() => hasThemeVariant(props.cover.src, props.cover.darkSrc))
const alt = computed(() => articleCoverAlt(props.cover, props.lang))
const coverStyle = computed(() => coverAspectStyle(props.cover))
const fitClass = computed(() => imageFitClass(props.cover.fit, 'cover'))
const focusStyle = computed(() => imageFocusStyle(props.cover.focus, props.cover.zoom))
const darkFocusStyle = computed(() => imageFocusStyle(
  props.cover.darkFocus ?? props.cover.focus,
  props.cover.darkZoom ?? props.cover.zoom,
))
const classes = computed(() => [
  'w-full',
  props.hover ? 'transition duration-500 group-hover:scale-[1.015]' : '',
  { 'aspect-[16/10]': !coverStyle.value },
  fitClass.value,
])
const styles = computed(() => [
  coverStyle.value,
  focusStyle.value,
])
const darkStyles = computed(() => [
  coverStyle.value,
  darkFocusStyle.value,
])
const width = computed(() => props.cover.width ?? 1200)
const height = computed(() => props.cover.height ?? 750)
</script>

<template>
  <template v-if="hasVariant">
    <img
      :src="articleCoverSrc(cover, 'dark')"
      :alt="alt"
      :lang="lang"
      :width="width"
      :height="height"
      :loading="loading"
      decoding="async"
      class="theme-media-dark"
      :class="classes"
      :style="darkStyles"
    />
    <img
      :src="articleCoverSrc(cover, 'light')"
      :alt="alt"
      :lang="lang"
      :width="width"
      :height="height"
      :loading="loading"
      decoding="async"
      class="theme-media-light"
      :class="classes"
      :style="styles"
    />
  </template>
  <img
    v-else
    :src="articleCoverSrc(cover, 'light')"
    :alt="alt"
    :lang="lang"
    :width="width"
    :height="height"
    :loading="loading"
    decoding="async"
    :class="classes"
    :style="styles"
  />
</template>
