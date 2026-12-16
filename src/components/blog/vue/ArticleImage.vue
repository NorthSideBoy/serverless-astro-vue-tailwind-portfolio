<script setup lang="ts">
import { computed } from 'vue'
import { imageFitClass, type ImageFit } from '@/data/imageFit'
import { imageFocusStyle, type ImageFocus } from '@/data/imageFocus'
import { hasThemeVariant } from '@/data/themeMedia'

const props = withDefaults(
  defineProps<{
    src: string
    darkSrc?: string
    alt: string
    width?: number
    height?: number
    fit?: ImageFit
    focus?: ImageFocus
    zoom?: number
    darkFocus?: ImageFocus
    darkZoom?: number
    loading?: 'lazy' | 'eager'
    imgClass?: string
  }>(),
  { fit: 'contain', loading: 'lazy', imgClass: '' },
)

const hasVariant = computed(() => hasThemeVariant(props.src, props.darkSrc))
const classes = computed(() =>
  props.imgClass
    ? props.imgClass
    : [
        'w-full',
        props.width && props.height ? 'h-full' : 'h-auto',
        imageFitClass(props.fit, 'contain'),
      ],
)
const lightFrameStyle = computed(() => imageFocusStyle(props.focus, props.zoom))
const darkFrameStyle = computed(() =>
  imageFocusStyle(props.darkFocus ?? props.focus, props.darkZoom ?? props.zoom),
)
</script>

<template>
  <template v-if="hasVariant">
    <img
      :src="darkSrc"
      :alt="alt"
      :width="width"
      :height="height"
      :loading="loading"
      decoding="async"
      class="theme-media-dark"
      :class="classes"
      :style="darkFrameStyle"
    />
    <img
      :src="src"
      :alt="alt"
      :width="width"
      :height="height"
      :loading="loading"
      decoding="async"
      class="theme-media-light"
      :class="classes"
      :style="lightFrameStyle"
    />
  </template>
  <img
    v-else
    :src="src"
    :alt="alt"
    :width="width"
    :height="height"
    :loading="loading"
    decoding="async"
    :class="classes"
    :style="lightFrameStyle"
  />
</template>
