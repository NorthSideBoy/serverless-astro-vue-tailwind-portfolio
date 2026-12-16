<script setup lang="ts">
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import { computed, ref, watch } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { Locale } from '@/data/content'
import { usePreferences } from '@/composables/usePreferences'
import AdminLocaleProvider from './preview/AdminLocaleProvider.vue'
import AdminArticlePreview from './preview/AdminArticlePreview.vue'
import AdminProjectPreview from './preview/AdminProjectPreview.vue'
import AdminReviewPreview from './preview/AdminReviewPreview.vue'
import AdminSectionPreview from './preview/AdminSectionPreview.vue'
import AdminSettingsPreview from './preview/AdminSettingsPreview.vue'
import AdminRecordPreview from './preview/AdminRecordPreview.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  collection: CollectionName
  data: Record<string, any>
  id: string
  closable?: boolean
  locale?: Locale
}>(), { closable: true, locale: 'es' })

const emit = defineEmits<{ close: [] }>()
const { theme } = usePreferences()
const previewTheme = ref<'dark' | 'light'>(theme.value)
const previewWidth = ref<'desktop' | 'mobile'>('desktop')
watch(theme, (value) => { previewTheme.value = value })
const isReview = computed(() => props.collection === 'reviews')
const effectiveLocale = computed<Locale>(() => {
  if (!isReview.value) return props.locale
  return props.data.locale === 'en' ? 'en' : 'es'
})
</script>

<template>
  <section class="flex min-h-0 flex-col border-line bg-section" aria-label="Vista previa del contenido">
    <header class="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-2.5">
      <span class="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
        <UiIcon name="eye" :size="13" /> Vista previa
      </span>
      <span class="flex-1" />
      <div class="flex items-center gap-1" role="group" aria-label="Tema de la vista previa">
        <button
          type="button"
          class="admin-preview-toggle"
          :class="previewTheme === 'dark' ? 'admin-preview-toggle--active' : ''"
          :aria-pressed="previewTheme === 'dark'"
          @click="previewTheme = 'dark'"
        >Oscuro</button>
        <button
          type="button"
          class="admin-preview-toggle"
          :class="previewTheme === 'light' ? 'admin-preview-toggle--active' : ''"
          :aria-pressed="previewTheme === 'light'"
          @click="previewTheme = 'light'"
        >Claro</button>
      </div>
      <div class="flex items-center gap-1" role="group" aria-label="Ancho de la vista previa">
        <button
          type="button"
          class="admin-preview-toggle"
          :class="previewWidth === 'mobile' ? 'admin-preview-toggle--active' : ''"
          :aria-pressed="previewWidth === 'mobile'"
          @click="previewWidth = 'mobile'"
        >Móvil</button>
        <button
          type="button"
          class="admin-preview-toggle"
          :class="previewWidth === 'desktop' ? 'admin-preview-toggle--active' : ''"
          :aria-pressed="previewWidth === 'desktop'"
          @click="previewWidth = 'desktop'"
        >Escritorio</button>
      </div>
      <span class="border border-line px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted"><span class="sr-only">Vista previa en </span>{{ effectiveLocale.toUpperCase() }}</span>
      <button v-if="closable" type="button" class="admin-icon-btn" aria-label="Cerrar vista previa" @click="emit('close')"><UiIcon name="x" :size="14" /></button>
    </header>
    <div class="admin-scroll min-h-0 flex-1 overflow-y-auto" tabindex="0" role="region" aria-label="Contenido de la vista previa">
      <div class="admin-preview-stage" :class="previewWidth === 'mobile' ? 'admin-preview-stage--mobile' : ''">
        <div class="admin-preview-surface h-full" :data-theme="previewTheme">
          <AdminLocaleProvider :locale="effectiveLocale">
            <div inert>
              <AdminArticlePreview v-if="collection === 'articles'" :data="data" :locale="effectiveLocale" :theme="previewTheme" />
              <AdminProjectPreview v-else-if="collection === 'projects'" :data="data" :locale="effectiveLocale" />
              <AdminReviewPreview v-else-if="collection === 'reviews'" :data="data" :locale="effectiveLocale" :id="id" />
              <AdminSectionPreview v-else-if="collection === 'siteSections'" :data="data" :locale="effectiveLocale" />
              <AdminSettingsPreview v-else-if="collection === 'siteSettings'" :data="data" :locale="effectiveLocale" />
              <AdminRecordPreview v-else :collection="collection" :data="data" :locale="effectiveLocale" :id="id" />
            </div>
          </AdminLocaleProvider>
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.admin-preview-toggle {
  min-height: 2rem;
  border: 1px solid var(--c-line);
  padding: 0.2rem 0.45rem;
  color: var(--c-muted);
  font-family: var(--font-mono);
  font-size: 10.5px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  transition: border-color 140ms ease, color 140ms ease, background-color 140ms ease;
}

.admin-preview-toggle:hover {
  border-color: var(--c-line-strong);
  color: var(--c-ink);
}

.admin-preview-toggle--active {
  border-color: var(--c-soft);
  background-color: color-mix(in srgb, var(--c-soft) 6%, transparent);
  color: var(--c-ink);
}

.admin-preview-toggle:focus-visible {
  outline: 2px solid var(--c-soft);
  outline-offset: 2px;
}

.admin-preview-stage {
  min-height: 100%;
}

.admin-preview-stage--mobile {
  max-width: 24.375rem;
  margin-inline: auto;
  border-inline: 1px solid var(--c-line);
}

.admin-preview-surface {
  background-color: var(--c-page);
  color: var(--c-ink);
}

@media (pointer: coarse) {
  .admin-preview-toggle {
    min-height: 2.75rem;
    min-width: 2.75rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-preview-toggle {
    transition: none;
  }
}
</style>
