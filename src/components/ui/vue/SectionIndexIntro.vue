<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import type { SectionInlineNode } from '@/data/schemas/sectionProse'
import { toHref } from '@/router/astroRouter'
import SealEyebrow from '@/components/ui/vue/SealEyebrow.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  locale: Locale
  index: {
    eyebrow: string
    title: string
    lead: SectionInlineNode[]
  }
  seal: string
  backLabel: string
  texture?: boolean
}>(), { texture: false })

const homeHref = computed(() => toHref({ name: 'home' }, props.locale, ''))
</script>

<template>
  <section
    :class="[
      'border-b border-line bg-page',
      texture ? 'projects-index-texture dot-field relative overflow-hidden' : '',
    ]"
  >
    <div class="shell page-intro-pad relative pt-12 @md:pt-16 @xl:pt-20">
      <a
        :href="homeHref"
        class="inline-flex min-h-11 items-center gap-2 font-mono text-[11px] uppercase tracking-[0.08em] text-muted transition hover:text-soft"
        ><UiIcon name="arrow-left" :size="14" />{{ backLabel }}</a>
      <div data-reveal="header" class="section-marker mt-8 max-w-[760px]">
        <p class="mono-label text-soft">
          <SealEyebrow :seal="seal" :label="index.eyebrow" />
        </p>
        <h1 class="type-page mt-5 font-display font-bold leading-[1.05] tracking-[-0.03em] text-ink">
          {{ index.title }}
        </h1>
        <p v-if="index.lead.length" class="section-header__lead section-lead text-muted">
          <RichInline :nodes="index.lead" :locale="locale" />
        </p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.projects-index-texture {
  --dot-field-height: 100%;
  --dot-field-strength: 65%;
  --dot-field-mask: linear-gradient(to right, black 0%, transparent 75%);
  --tex-dot-core: var(--c-muted);
  --tex-dot-edge: var(--c-line-strong);
}
</style>
