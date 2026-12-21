<script setup lang="ts">
import type { Locale } from '@/data/content'
import type { ArticleBlock } from '@/data/schemas/article'
import ArticleInline from './ArticleInline.vue'

type ListBlock = Extract<ArticleBlock, { type: 'list' }>

defineProps<{
  block: ListBlock
  locale: Locale
  footnotes: Record<string, number>
}>()
</script>

<template>
  <ol
    v-if="block.ordered"
    :start="block.start"
    class="mt-6 max-w-[72ch] space-y-3"
  >
    <li v-for="(item, index) in block.items" :key="index" class="flex gap-4">
      <span
        class="mt-[2px] shrink-0 font-mono text-[11px] font-medium tracking-[0.08em] text-soft"
        aria-hidden="true"
      >{{ String((block.start ?? 1) + index).padStart(2, '0') }}</span>
      <div class="min-w-0">
        <p class="type-copy leading-[1.75] text-ink/85">
          <ArticleInline :nodes="item.segments" :locale="locale" :footnotes="footnotes" />
        </p>
        <ul v-if="item.children?.length" class="mt-2 space-y-2">
          <li
            v-for="(child, childIndex) in item.children"
            :key="childIndex"
            class="flex gap-3.5"
          >
            <span class="mt-[10px] h-1 w-1 shrink-0 rounded-full bg-soft" aria-hidden="true" />
            <p class="type-copy leading-[1.75] text-ink/85">
              <ArticleInline :nodes="child.segments" :locale="locale" :footnotes="footnotes" />
            </p>
          </li>
        </ul>
      </div>
    </li>
  </ol>
  <ul v-else class="mt-6 max-w-[72ch] space-y-3">
    <li v-for="(item, index) in block.items" :key="index" class="flex gap-3.5">
      <span class="mt-[10px] h-1 w-1 shrink-0 rounded-full bg-soft" aria-hidden="true" />
      <div class="min-w-0">
        <p class="type-copy leading-[1.75] text-ink/85">
          <ArticleInline :nodes="item.segments" :locale="locale" :footnotes="footnotes" />
        </p>
        <ul v-if="item.children?.length" class="mt-2 space-y-2">
          <li
            v-for="(child, childIndex) in item.children"
            :key="childIndex"
            class="flex gap-3.5"
          >
            <span class="mt-[10px] h-1 w-1 shrink-0 rounded-full bg-soft" aria-hidden="true" />
            <p class="type-copy leading-[1.75] text-ink/85">
              <ArticleInline :nodes="child.segments" :locale="locale" :footnotes="footnotes" />
            </p>
          </li>
        </ul>
      </div>
    </li>
  </ul>
</template>
