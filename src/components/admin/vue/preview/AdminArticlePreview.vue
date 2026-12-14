<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Locale } from '@/data/content'
import { articleBlockSchema, type ArticleBlock } from '@/data/schemas/article'
import { articleCoverAlt, articleCoverSrc, articleReadTime, buildArticleIndex, formatArticleDate } from '@/data/articleUtils'
import { mediaUrl } from '@/components/admin/lib/format'
import { asRecord, asString } from '@/components/admin/lib/shared'
import { useAdminStore } from '@/components/admin/lib/store'
import { usePreferences } from '@/composables/usePreferences'
import ArticleBlockView from '@/components/blog/vue/ArticleBlock.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{ data: Record<string, any>; locale: Locale }>()
const store = useAdminStore()
const { theme } = usePreferences()

const translations = computed(() => asRecord(props.data.translations))
const activeLang = computed<'es' | 'en'>(() => translations.value[props.locale] ? props.locale : props.locale === 'es' ? 'en' : 'es')
const translation = computed(() => asRecord(translations.value[activeLang.value]))
const fallback = computed(() => activeLang.value !== props.locale)
const blocks = computed<ArticleBlock[]>(() => {
  const raw = Array.isArray(translation.value.blocks) ? translation.value.blocks : []
  return raw.filter((block): block is ArticleBlock => articleBlockSchema.safeParse(block).success)
})
const renderBlocks = computed<ArticleBlock[]>(() => blocks.value.map((block) => {
  if (block.type === 'image') {
    return {
      ...block,
      src: mediaUrl(block.src),
      ...(block.darkSrc ? { darkSrc: mediaUrl(block.darkSrc) } : {}),
    }
  }
  if (block.type === 'gallery') {
    return {
      ...block,
      items: block.items.map((item) => ({
        ...item,
        src: mediaUrl(item.src),
        ...(item.darkSrc ? { darkSrc: mediaUrl(item.darkSrc) } : {}),
      })),
    }
  }
  if (block.type === 'file') {
    return { ...block, src: mediaUrl(block.src) }
  }
  return block
}))
const invalidCount = computed(() => (Array.isArray(translation.value.blocks) ? translation.value.blocks.length : 0) - blocks.value.length)

const cover = computed(() => asRecord(props.data.cover))
const coverFailed = ref(false)
const coverSrc = computed(() => {
  try {
    return mediaUrl(articleCoverSrc({
      src: asString(cover.value.src) || '',
      darkSrc: asString(cover.value.darkSrc) || undefined,
      alt: { es: asString(asRecord(cover.value.alt).es), en: asString(asRecord(cover.value.alt).en) },
      width: typeof cover.value.width === 'number' ? cover.value.width : undefined,
      height: typeof cover.value.height === 'number' ? cover.value.height : undefined,
    }, theme.value))
  } catch {
    return asString(cover.value.src)
  }
})
const coverAlt = computed(() => {
  try {
    return articleCoverAlt({
      src: asString(cover.value.src) || '',
      alt: { es: asString(asRecord(cover.value.alt).es), en: asString(asRecord(cover.value.alt).en) },
    }, activeLang.value)
  } catch {
    return ''
  }
})
const coverAspect = computed(() => {
  const width = Number(cover.value.width)
  const height = Number(cover.value.height)
  return width && height ? { aspectRatio: `${width}/${height}` } : undefined
})
watch(coverSrc, () => { coverFailed.value = false })

const title = computed(() => asString(translation.value.title) || 'Artículo sin título')
const excerpt = computed(() => asString(translation.value.excerpt))
const category = computed(() => asString(translation.value.category))
const author = computed(() => store.siteAuthor.value)
const authorName = computed(() => author.value ? asString(author.value.name) || 'Autor sin nombre' : 'Firma sin configurar')
const authorInitials = computed(() => author.value ? asString(author.value.initials) || '—' : '—')

const footnotes = computed(() => {
  try {
    const index = buildArticleIndex({
      title: title.value,
      excerpt: excerpt.value,
      category: category.value,
      blocks: blocks.value,
    })
    return Object.fromEntries(index.footnoteNumbers)
  } catch {
    return {}
  }
})
const readMinutes = computed(() => {
  try {
    return articleReadTime({ title: title.value, excerpt: excerpt.value, category: category.value, blocks: blocks.value })
  } catch {
    return 0
  }
})
const displayDate = computed(() => {
  if (props.data.status !== 'published') return 'Borrador · no publicado'
  const value = asString(props.data.publishedAt)
  return /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? formatArticleDate(value, activeLang.value)
    : 'Fecha al guardar como publicado'
})
</script>

<template>
  <div class="bg-page">
    <div class="border-b border-line px-5 py-6 md:px-8">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p :lang="activeLang" class="font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">{{ category || 'Sin categoría' }}</p>
        <span v-for="lang in (['es', 'en'] as const)" :key="lang" class="border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em]" :class="translations[lang] ? 'text-muted' : 'text-danger/70'">{{ lang }}</span>
      </div>
      <h2 :lang="activeLang" class="type-article mt-4 font-display font-bold leading-[1.08] tracking-[-0.03em] text-ink">{{ title }}</h2>
      <p v-if="excerpt" :lang="activeLang" class="section-lead mt-3 text-muted">{{ excerpt }}</p>
      <div class="mt-5 flex flex-wrap items-center gap-x-6 gap-y-2 border-y border-line py-3">
        <span class="flex items-center gap-2">
          <span class="grid h-8 w-8 place-items-center border border-line font-display text-[12px] font-bold text-soft">{{ authorInitials }}</span>
          <span class="text-[12px] font-semibold text-ink">{{ authorName }}</span>
        </span>
        <span class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ displayDate }}</span>
        <span class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ readMinutes }} min</span>
        <span v-if="fallback" class="flex items-center gap-1 font-mono text-[10px] uppercase tracking-[0.08em] text-soft"><UiIcon name="circle-exclamation-point" :size="11" /> Sin {{ locale.toUpperCase() }}</span>
      </div>
    </div>

    <div class="px-5 py-6 md:px-8">
      <figure v-if="coverSrc && !coverFailed" class="mb-7 overflow-hidden border border-line bg-sunken">
        <img :src="coverSrc" :alt="coverAlt" :style="coverAspect" class="w-full object-cover" @error="coverFailed = true" />
      </figure>
      <div v-else class="mb-7 flex aspect-[16/10] items-center justify-center border border-dashed border-line-strong/70 bg-sunken/40 text-muted">
        <span class="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.08em]"><UiIcon name="image" :size="15" /> {{ coverFailed && coverSrc ? 'No se pudo cargar la portada' : 'Portada pendiente' }}</span>
      </div>

      <div v-if="blocks.length" class="article-body max-w-[72ch]" :lang="activeLang">
        <ArticleBlockView
          v-for="(block, blockIndex) in renderBlocks"
          :key="`${block.id ?? 'block'}-${blockIndex}`"
          :block="block"
          :block-index="blockIndex"
          :locale="activeLang"
          :footnotes="footnotes"
        />
      </div>
      <div v-else class="border border-dashed border-line-strong/70 bg-page/40 p-6 text-center text-[13px] text-muted">
        La traducción no tiene bloques todavía.
      </div>

      <p v-if="invalidCount" class="mt-5 flex items-center gap-2 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">
        <UiIcon name="circle-exclamation-point" :size="14" /> {{ invalidCount }} {{ invalidCount === 1 ? 'bloque no se muestra' : 'bloques no se muestran' }} hasta corregir sus campos.
      </p>
    </div>
  </div>
</template>
