<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { Locale } from '@/data/content'
import { useAdminStore } from '@/components/admin/lib/store'
import { clonePlain } from '@/components/admin/lib/shared'
import { projectOnHome } from '@/data/projects'
import { usePreferences } from '@/composables/usePreferences'
import { buildPreviewModel, normalizePreviewRecords } from './preview/previewModel'
import { loadPreviewTechIcons } from './preview/previewTechIcons'
import PreviewSurface from './preview/PreviewSurface.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  collection: CollectionName
  data: Record<string, any>
  id: string
  closable?: boolean
  locale?: Locale
}>(), { closable: true, locale: 'es' })

const emit = defineEmits<{ close: [] }>()
const store = useAdminStore()
const { theme } = usePreferences()
const previewTheme = ref<'dark' | 'light'>(theme.value)
const previewWidth = ref<'panel' | 'mobile'>('panel')
const selectedSurface = ref('')
const iconsVersion = ref(0)

watch(theme, (value) => { previewTheme.value = value })

const isReview = computed(() => props.collection === 'reviews')
const effectiveLocale = computed<Locale>(() => {
  if (!isReview.value) return props.locale
  return props.data.locale === 'en' ? 'en' : 'es'
})

const baseRecords = computed(() => normalizePreviewRecords(store.records))
const model = computed(() => {
  void iconsVersion.value
  return buildPreviewModel(baseRecords.value, {
    collection: props.collection,
    id: props.id,
    data: clonePlain(props.data) as Record<string, unknown>,
  })
})

const needsStackIcons = computed(() =>
  props.collection === 'technologies'
  || props.collection === 'stackGroups'
  || (props.collection === 'siteSections' && String(props.data.sectionId ?? props.data.slug ?? '') === 'stack'))

watch(needsStackIcons, (needed) => {
  if (!needed) return
  void loadPreviewTechIcons().then(() => { iconsVersion.value += 1 })
}, { immediate: true })

type SurfaceOption = { id: string; label: string }
const surfaces = computed<SurfaceOption[]>(() => {
  switch (props.collection) {
    case 'articles':
      return [{ id: 'article', label: 'Artículo' }]
    case 'projects': {
      const project = model.value.projects.find((entry) => entry.id === props.id)
      const options: SurfaceOption[] = [{ id: 'projects', label: 'Proyectos' }]
      if (project && projectOnHome(project, model.value.projects)) {
        options.push({ id: 'home', label: 'Inicio' })
      }
      return options
    }
    case 'siteSections': {
      const sectionId = String(props.data.sectionId ?? props.data.slug ?? '')
      if (sectionId === 'projects') {
        return [
          { id: 'home', label: 'Inicio' },
          { id: 'projects', label: 'Índice de proyectos' },
        ]
      }
      if (sectionId === 'blog') {
        return [
          { id: 'home', label: 'Inicio' },
          { id: 'blog', label: 'Índice del blog' },
        ]
      }
      return [{ id: 'home', label: 'Sección' }]
    }
    case 'siteSettings':
      return [
        { id: 'header', label: 'Cabecera' },
        { id: 'hero', label: 'Portada' },
        { id: 'contact', label: 'Contacto' },
        { id: 'footer', label: 'Pie' },
        { id: 'author', label: 'Autor' },
        { id: 'seo', label: 'SEO y redes' },
      ]
    default:
      return [{ id: 'document', label: 'Documento' }]
  }
})

watch(surfaces, (options) => {
  if (!options.some((option) => option.id === selectedSurface.value)) {
    selectedSurface.value = options[0]?.id ?? 'document'
  }
}, { immediate: true })

function onPreviewClick(event: MouseEvent) {
  const target = event.target as Element | null
  const anchor = target?.closest?.('a')
  if (!anchor) return
  const href = anchor.getAttribute('href') ?? ''
  if (!href.startsWith('#')) event.preventDefault()
}
</script>

<template>
  <section class="admin-preview-pane flex min-h-0 flex-col border-line bg-section" aria-label="Vista previa del contenido">
    <header class="flex flex-wrap items-center gap-2 border-b border-line px-3.5 py-2.5">
      <span class="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">
        <UiIcon name="eye" :size="13" /> Vista previa
      </span>
      <span class="flex-1" />
      <div v-if="surfaces.length > 1" class="flex flex-wrap items-center gap-1" role="group" aria-label="Superficie de la vista previa">
        <button
          v-for="option in surfaces"
          :key="option.id"
          type="button"
          class="admin-preview-toggle"
          :class="selectedSurface === option.id ? 'admin-preview-toggle--active' : ''"
          :aria-pressed="selectedSurface === option.id"
          @click="selectedSurface = option.id"
        >{{ option.label }}</button>
      </div>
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
          :class="previewWidth === 'panel' ? 'admin-preview-toggle--active' : ''"
          :aria-pressed="previewWidth === 'panel'"
          @click="previewWidth = 'panel'"
        >Panel</button>
      </div>
      <span class="border border-line px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted"><span class="sr-only">Vista previa en </span>{{ effectiveLocale.toUpperCase() }}</span>
      <button v-if="closable" type="button" class="admin-icon-btn" aria-label="Cerrar vista previa" @click="emit('close')"><UiIcon name="x" :size="14" /></button>
    </header>
    <div class="admin-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden" tabindex="0" role="region" aria-label="Contenido de la vista previa">
      <div class="admin-preview-stage" :class="previewWidth === 'mobile' ? 'admin-preview-stage--mobile' : ''">
        <div
          class="admin-preview-surface @container"
          :data-theme="previewTheme"
          :lang="effectiveLocale"
          @click.capture="onPreviewClick"
          @submit.capture.prevent
        >
          <PreviewSurface
            :key="`${collection}:${id}:${selectedSurface}:${effectiveLocale}`"
            :model="model"
            :collection="collection"
            :collection-id="id"
            :data="data"
            :locale="effectiveLocale"
            :theme="previewTheme"
            :surface="selectedSurface"
          />
        </div>
      </div>
    </div>
  </section>
</template>

<style scoped>
.admin-preview-pane {
  height: calc(100dvh - 9rem);
  min-height: 28rem;
}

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
  width: 100%;
  min-width: 0;
  min-height: 100%;
  background-color: var(--c-page);
}

.admin-preview-stage--mobile {
  width: 100%;
  max-width: 24.375rem;
  margin-inline: auto;
  border-inline: 1px solid var(--c-line);
}

.admin-preview-surface {
  width: 100%;
  min-width: 0;
  min-height: 100%;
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
