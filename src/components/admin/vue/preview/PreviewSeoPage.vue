<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import { blogPath, homePath, projectsPath, reviewsPath } from '@/data/paths'
import type { PreviewContentModel } from './previewModel'

const props = defineProps<{ model: PreviewContentModel; locale: Locale; section?: 'blog' | 'projects' | 'reviews' }>()
const meta = computed(() => props.section && props.model.sections[props.section][props.locale].index?.meta)
const title = computed(() => meta.value?.title ?? props.model.settings.seo.title[props.locale])
const description = computed(() => meta.value?.description ?? props.model.settings.seo.description[props.locale])
const url = computed(() => (
  props.section === 'blog' ? blogPath
    : props.section === 'projects' ? projectsPath
      : props.section === 'reviews' ? reviewsPath
        : homePath
)(props.locale))
const imageAlt = computed(() => props.model.settings.seo.ogImageAlt[props.locale])
</script>

<template>
  <div class="shell page-content-pad pt-10">
    <div class="mx-auto max-w-[760px]">
      <p class="mono-label text-soft">Vista en buscadores y redes</p>
      <article class="mt-4 border border-line bg-page p-5 md:p-6">
        <p class="break-all font-mono text-[11px] text-muted">{{ url }}</p>
        <h1 class="mt-1.5 font-display text-[20px] font-semibold leading-snug text-soft">{{ title }}</h1>
        <p class="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-muted">{{ description }}</p>
        <p class="mt-4 border-t border-line pt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
          Imagen social · {{ imageAlt }}
        </p>
      </article>
    </div>
  </div>
</template>
