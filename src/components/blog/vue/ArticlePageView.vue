<script setup lang="ts">
import type { Locale } from '@/data/content'
import type { Article } from '@/data/schemas/article'
import ArticleView from './ArticleView.vue'

defineProps<{
  locale: Locale
  article: Article
  items: Article[]
}>()
</script>

<template>
  <div class="fixed inset-x-0 top-0 z-[70] h-[2px]" aria-hidden="true">
    <div data-reading-progress class="h-full origin-left scale-x-0" style="background-image:linear-gradient(90deg,var(--c-action),var(--c-action-2))" />
  </div>
  <ArticleView :locale="locale" :article="article" :items="items" />
</template>
