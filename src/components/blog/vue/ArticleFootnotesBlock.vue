<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { ArticleBlock } from '@/data/schemas/article'
import ArticleInline from './ArticleInline.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

type FootnotesBlock = Extract<ArticleBlock, { type: 'footnotes' }>

const props = defineProps<{
  block: FootnotesBlock
  locale: Locale
  footnotes: Record<string, number>
}>()

const copy = computed(() => content[props.locale])
const number = (id: string) => props.footnotes[id] ?? 0
const ordered = computed(() => [...props.block.items].sort((a, b) => number(a.id) - number(b.id)))
</script>

<template>
  <section
    class="mt-12 max-w-[72ch] border-t border-line pt-6"
    :aria-label="copy.articlePage.footnotesTitle"
  >
    <h2 class="mono-label text-muted">{{ copy.articlePage.footnotesTitle }}</h2>
    <ol class="mt-4 space-y-4">
      <li
        v-for="item in ordered"
        :id="`fn-${item.id}`"
        :key="item.id"
        class="type-support flex gap-3 leading-[1.7] text-ink/80"
      >
        <span class="shrink-0 font-mono text-[11px] font-medium tracking-[0.08em] text-soft">
          {{ number(item.id) }}
        </span>
        <div class="min-w-0">
          <p>
            <ArticleInline :nodes="item.segments" :locale="locale" :footnotes="footnotes" />
          </p>
          <a
            :href="`#fnref-${item.id}`"
            class="type-meta mt-1 inline-flex min-h-8 items-center gap-1 font-mono uppercase tracking-[0.08em] text-muted transition hover:text-soft"
          ><UiIcon name="arrow-up" :size="11" /><span class="sr-only">{{
            copy.articlePage.backToReference
          }}</span></a>
        </div>
      </li>
    </ol>
  </section>
</template>
