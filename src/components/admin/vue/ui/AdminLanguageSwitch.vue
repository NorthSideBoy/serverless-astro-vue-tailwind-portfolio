<script setup lang="ts">
import { languageLabel, type AdminLocale } from '@/components/admin/lib/locale'

const props = withDefaults(defineProps<{
  label?: string
  errors?: Record<AdminLocale, number>
  compact?: boolean
}>(), {
  label: 'Idioma del contenido',
  errors: () => ({ es: 0, en: 0 }),
  compact: false,
})

const model = defineModel<AdminLocale>({ required: true })

function errorCount(locale: AdminLocale): number {
  return props.errors?.[locale] ?? 0
}

function accessibleLabel(locale: AdminLocale): string {
  const count = errorCount(locale)
  return `${locale.toUpperCase()} · ${languageLabel(locale)}${count ? `, ${count} ${count === 1 ? 'error' : 'errores'}` : ''}`
}
</script>

<template>
  <div
    class="inline-flex shrink-0 items-stretch border border-line bg-page/30"
    role="group"
    :aria-label="label"
    data-language-switch
  >
    <button
      v-for="locale in (['es', 'en'] as const)"
      :key="locale"
      type="button"
      class="relative inline-flex min-h-11 items-center justify-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.08em] transition sm:min-h-9"
      :class="[
        compact ? 'px-2.5' : 'px-3',
        model === locale ? 'bg-soft/[0.08] font-semibold text-soft' : 'text-muted hover:text-ink',
      ]"
      :aria-pressed="model === locale"
      :aria-label="accessibleLabel(locale)"
      :data-language="locale"
      :title="accessibleLabel(locale)"
      @click="model = locale"
    >
      {{ locale.toUpperCase() }}
      <span
        v-if="errorCount(locale)"
        class="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-danger"
        aria-hidden="true"
      />
      <span v-if="errorCount(locale)" class="sr-only">{{ errorCount(locale) }} {{ errorCount(locale) === 1 ? 'error' : 'errores' }}</span>
    </button>
  </div>
</template>
