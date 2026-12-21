<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { Author } from '@/data/schemas/author'
import { toHref } from '@/router/astroRouter'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{ author: Author; locale: Locale }>()
const copy = computed(() => content[props.locale])
const homeHref = computed(() => toHref({ name: 'home' }, props.locale, ''))
const contactHref = computed(() => toHref({ name: 'home', hash: '#contact' }, props.locale, ''))
</script>

<template>
  <div class="mt-14 border border-line bg-panel/15 p-6 @md:p-7">
    <p class="mono-label text-muted">{{ copy.articlePage.authorLabel }}</p>
    <div class="mt-4 flex flex-col gap-4 @md:flex-row @md:items-center @md:justify-between">
      <div class="min-w-0">
        <p class="font-display text-[18px] font-semibold tracking-[-0.01em] text-ink">
          {{ author.name }}
        </p>
        <p class="type-copy-compact mt-2 max-w-[440px] leading-[1.7] text-muted">
          {{ author.note[locale] }}
        </p>
      </div>
      <a
        :href="contactHref"
        class="type-meta inline-flex min-h-11 shrink-0 items-center gap-2 font-mono uppercase tracking-[0.08em] text-soft transition hover:text-ink"
        >{{ copy.articlePage.authorCta }}
        <UiIcon name="arrow-right" :size="13"
      /></a>
    </div>
  </div>
</template>
