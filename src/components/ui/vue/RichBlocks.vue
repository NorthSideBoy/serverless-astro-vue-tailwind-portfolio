<script setup lang="ts">
import { content, type Locale } from '@/data/content'
import type { SectionProseBlock } from '@/data/schemas/sectionProse'
import { isExternalHref } from '@/lib/linkTarget'
import RichInline from './RichInline.vue'
import RichList from './RichList.vue'

defineProps<{
  blocks: SectionProseBlock[]
  locale: Locale
}>()

const toneClass: Record<string, string> = {
  note: 'border-line bg-panel/15',
  tip: 'border-status/40 bg-status/[0.04]',
  warning: 'border-soft/40 bg-soft/[0.04]',
  important: 'border-danger/40 bg-danger/[0.04]',
}

function isExternal(href: string | undefined): boolean {
  return Boolean(href && isExternalHref(href))
}
</script>

<template>
  <div class="space-y-5">
    <template v-for="(block, index) in blocks" :key="index">
      <p v-if="block.type === 'paragraph'" class="leading-[1.8] text-muted">
        <RichInline :nodes="block.segments" :locale="locale" />
      </p>

      <RichList
        v-else-if="block.type === 'list'"
        :items="block.items"
        :locale="locale"
        :ordered="Boolean(block.ordered)"
      />

      <blockquote v-else-if="block.type === 'quote'" class="border-l-2 border-soft/40 pl-4 text-muted">
        <p class="leading-[1.75]"><RichInline :nodes="block.segments" :locale="locale" /></p>
        <footer v-if="block.cite" class="mt-2 font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
          — <a
            v-if="block.cite.href"
            :href="block.cite.href"
            :target="isExternal(block.cite.href) ? '_blank' : undefined"
            :rel="isExternal(block.cite.href) ? 'noopener noreferrer' : undefined"
            class="text-soft underline decoration-soft/40 underline-offset-4"
          >{{ block.cite.text }}</a>
          <span v-else>{{ block.cite.text }}</span>
        </footer>
      </blockquote>

      <aside
        v-else-if="block.type === 'callout'"
        class="border p-4 text-[13px] leading-relaxed text-muted"
        :class="toneClass[block.tone ?? 'note']"
      >
        <p class="font-mono text-[10px] uppercase tracking-[0.08em] text-soft">
          {{ block.title || content[locale].articlePage.calloutTones[block.tone ?? 'note'] }}
        </p>
        <p class="mt-2"><RichInline :nodes="block.segments" :locale="locale" /></p>
      </aside>

      <hr v-else-if="block.type === 'divider'" class="border-line" />
    </template>
  </div>
</template>
