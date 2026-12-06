<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import SealEyebrow from '@/components/ui/vue/SealEyebrow.vue'

const props = defineProps<{ data: Record<string, any>; locale: Locale }>()
const copy = computed(() => props.data.copy?.[props.locale] ?? props.data.copy?.es ?? {})
const other = computed(() => props.data.copy?.[props.locale === 'es' ? 'en' : 'es'] ?? {})
const label = computed(() => String(props.data.id ?? 'sección'))
const author = computed(() => props.data.id === 'blog' ? props.data.author : null)
const authorNote = computed(() => author.value?.note?.[props.locale] ?? author.value?.note?.es ?? '')
</script>

<template>
  <div class="border border-line bg-page p-6 md:p-8">
    <p class="font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-soft">
      <SealEyebrow :seal="''" :label="copy.eyebrow || other.eyebrow || 'Antetítulo'" />
    </p>
    <h2 class="type-chapter mt-4 max-w-[20ch] font-display font-bold leading-[1.05] tracking-[-0.025em] text-ink">
      {{ copy.title || other.title || 'Título de la sección' }}
    </h2>
    <p class="section-lead mt-4 max-w-[60ch] text-muted">{{ copy.lead || other.lead || 'Entradilla de la sección.' }}</p>
    <p v-if="copy.note || other.note" class="mt-4 max-w-[60ch] border-t border-line pt-4 text-[13px] leading-relaxed text-muted">{{ copy.note || other.note }}</p>

    <div v-if="copy.moreTitle || other.moreTitle" class="mt-8 border border-line bg-panel/15 p-4">
      <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ copy.moreEyebrow || other.moreEyebrow || 'Ver más' }}</p>
      <p class="mt-2 font-display text-[18px] font-semibold text-ink">{{ copy.moreTitle || other.moreTitle }}</p>
      <p class="mt-1 text-[13px] leading-relaxed text-muted">{{ copy.moreLead || other.moreLead }}</p>
    </div>

    <div v-if="copy.index || other.index" class="mt-4 border border-line bg-panel/15 p-4">
      <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Índice / {{ locale.toUpperCase() }}</p>
      <p class="mt-2 font-display text-[17px] font-semibold text-ink">{{ (copy.index ?? other.index)?.title }}</p>
      <p class="mt-1 text-[13px] leading-relaxed text-muted">{{ (copy.index ?? other.index)?.lead }}</p>
      <p class="mt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ (copy.index ?? other.index)?.meta?.title }} · {{ (copy.index ?? other.index)?.meta?.description }}</p>
    </div>

    <div v-if="author" class="mt-6 border-t border-line pt-5">
      <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Firma del autor</p>
      <div class="mt-3 flex items-start gap-3">
        <span class="grid h-10 w-10 shrink-0 place-items-center border border-line font-display text-[12px] font-bold text-soft">{{ author.initials || '··' }}</span>
        <div class="min-w-0">
          <p class="font-display text-[17px] font-semibold text-ink">{{ author.name || 'Autor' }}</p>
          <p class="mt-1 text-[13px] leading-relaxed text-muted">{{ authorNote }}</p>
        </div>
      </div>
    </div>

    <p class="mt-6 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">Sección fija · {{ label }}</p>
  </div>
</template>
