<script setup lang="ts">
import type { Locale } from '@/data/content'
import type { SectionListItem } from '@/data/schemas/sectionProse'
import RichInline from './RichInline.vue'

defineOptions({ name: 'RichList' })

withDefaults(defineProps<{
  items: SectionListItem[]
  locale: Locale
  ordered?: boolean
}>(), {
  ordered: false,
})
</script>

<template>
  <component :is="ordered ? 'ol' : 'ul'" class="space-y-2 pl-5" :class="ordered ? 'list-decimal' : 'list-disc'">
    <li v-for="(item, index) in items" :key="index" class="pl-1 leading-[1.75] text-muted">
      <RichInline :nodes="item.segments" :locale="locale" />
      <RichList
        v-if="item.children?.length"
        :items="item.children"
        :locale="locale"
        :ordered="ordered"
        class="mt-2"
      />
    </li>
  </component>
</template>
