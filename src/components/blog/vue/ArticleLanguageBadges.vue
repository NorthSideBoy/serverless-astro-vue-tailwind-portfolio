<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { Article } from '@/data/schemas/article'
import { availableArticleLanguages } from '@/data/articleUtils'

const props = withDefaults(defineProps<{
  article: Article
  locale: Locale
  compact?: boolean
}>(), { compact: false })

const languages = computed(() => availableArticleLanguages(props.article))
const label = computed(() => content[props.locale].ui.availableLanguages)
const itemClass = computed(() => props.compact
  ? 'border border-line px-1.5 py-0.5 text-[10px] text-muted'
  : 'border border-line px-1.5 py-0.5 font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted')
</script>

<template>
  <span
    class="inline-flex flex-wrap gap-1"
    :aria-label="label"
  >
    <span
      v-for="language in languages"
      :key="language"
      :class="itemClass"
    >{{ language.toUpperCase() }}</span>
  </span>
</template>
