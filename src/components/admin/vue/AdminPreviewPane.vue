<script setup lang="ts">
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import { computed, ref } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { Locale } from '@/data/content'
import AdminLocaleProvider from './preview/AdminLocaleProvider.vue'
import AdminArticlePreview from './preview/AdminArticlePreview.vue'
import AdminProjectPreview from './preview/AdminProjectPreview.vue'
import AdminReviewPreview from './preview/AdminReviewPreview.vue'
import AdminSectionPreview from './preview/AdminSectionPreview.vue'
import AdminSettingsPreview from './preview/AdminSettingsPreview.vue'
import AdminRecordPreview from './preview/AdminRecordPreview.vue'
import AdminLanguageSwitch from './ui/AdminLanguageSwitch.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  collection: CollectionName
  data: Record<string, any>
  id: string
  closable?: boolean
}>(), { closable: true })

const emit = defineEmits<{ close: [] }>()
const previewLocale = ref<Locale>('es')
const isReview = computed(() => props.collection === 'reviews')
const effectiveLocale = computed<Locale>(() => {
  if (!isReview.value) return previewLocale.value
  return props.data.locale === 'en' ? 'en' : 'es'
})
</script>

<template>
  <section class="flex min-h-0 flex-col border-line bg-section" aria-label="Vista previa del contenido">
    <header class="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-2.5">
      <span class="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
        <UiIcon name="eye" :size="13" /> Vista previa
      </span>
      <span class="border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">Datos sin publicar</span>
      <span class="flex-1" />
      <AdminLanguageSwitch v-if="!isReview" v-model="previewLocale" label="Idioma de la vista previa" compact />
      <span v-else class="border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ effectiveLocale.toUpperCase() }}</span>
      <button v-if="closable" type="button" class="admin-icon-btn" aria-label="Cerrar vista previa" @click="emit('close')"><UiIcon name="x" :size="14" /></button>
    </header>
    <div class="admin-scroll min-h-0 flex-1 overflow-y-auto">
      <AdminLocaleProvider :locale="effectiveLocale">
        <div inert>
          <AdminArticlePreview v-if="collection === 'articles'" :data="data" :locale="effectiveLocale" />
          <AdminProjectPreview v-else-if="collection === 'projects'" :data="data" :locale="effectiveLocale" />
          <AdminReviewPreview v-else-if="collection === 'reviews'" :data="data" :locale="effectiveLocale" :id="id" />
          <AdminSectionPreview v-else-if="collection === 'siteSections'" :data="data" :locale="effectiveLocale" />
          <AdminSettingsPreview v-else-if="collection === 'siteSettings'" :data="data" :locale="effectiveLocale" />
          <AdminRecordPreview v-else :collection="collection" :data="data" :locale="effectiveLocale" :id="id" />
        </div>
      </AdminLocaleProvider>
    </div>
  </section>
</template>
