<script setup lang="ts">
import { computed, inject, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { Locale } from '@/data/content'
import { sectionDefinition, sectionEditorTabs } from '@/data/sections/definitions'
import { useAdminStore } from '@/components/admin/lib/store'
import { sectionSurfaceKey } from '@/components/admin/lib/context'
import { clonePlain } from '@/components/admin/lib/shared'
import { projectMediaIssue } from '@/components/admin/lib/mediaDraft'
import { projectOnHome } from '@/data/projects'
import { usePreferences } from '@/composables/usePreferences'
import { buildPreviewModel, normalizePreviewRecords, previewSectionDraft } from './preview/previewModel'
import { loadPreviewTechIcons } from './preview/previewTechIcons'
import PreviewSurface from './preview/PreviewSurface.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  collection: CollectionName
  data: Record<string, unknown>
  id: string
  closable?: boolean
  locale?: Locale
}>(), { closable: true, locale: 'es' })

const emit = defineEmits<{ close: [] }>()
const store = useAdminStore()
const { theme } = usePreferences()
const previewTheme = ref<'dark' | 'light'>(theme.value)
const previewWidth = ref<'panel' | 'mobile'>('panel')
const selectedSurface = props.collection === 'siteSections' ? inject(sectionSurfaceKey, ref('home')) : ref('')
const iconsVersion = ref(0)
const pane = ref<HTMLElement | null>(null)
let paneObserver: ResizeObserver | undefined
const previewData = shallowRef<Record<string, unknown>>(clonePlain(props.data) as Record<string, unknown>)
let previewTimer: number | undefined

function schedulePreviewData(value: Record<string, unknown>) {
  if (typeof window === 'undefined') {
    previewData.value = clonePlain(value) as Record<string, unknown>
    return
  }
  if (previewTimer) window.clearTimeout(previewTimer)
  previewTimer = window.setTimeout(() => {
    previewTimer = undefined
    previewData.value = clonePlain(value) as Record<string, unknown>
  }, 120)
}

watch(() => props.data, schedulePreviewData, { deep: true })
watch(() => [props.collection, props.id] as const, () => {
  if (previewTimer) window.clearTimeout(previewTimer)
  previewTimer = undefined
  previewData.value = clonePlain(props.data) as Record<string, unknown>
})

watch(theme, (value) => { previewTheme.value = value })

function syncPaneWidth(width: number) {
  // A narrow preview pane already renders the real mobile width; forcing the
  // 390px simulation there only squeezes the content a second time.
  if (width < 480 && previewWidth.value !== 'panel') previewWidth.value = 'panel'
}

onMounted(() => {
  ensurePreviewIcons(needsStackIcons.value)
  if (typeof ResizeObserver === 'undefined' || !pane.value) return
  paneObserver = new ResizeObserver((entries) => {
    const width = entries[0]?.contentRect.width
    if (typeof width === 'number') syncPaneWidth(width)
  })
  paneObserver.observe(pane.value)
})

onBeforeUnmount(() => {
  paneObserver?.disconnect()
  if (previewTimer) window.clearTimeout(previewTimer)
})

const isReview = computed(() => props.collection === 'reviews')
const effectiveLocale = computed<Locale>(() => {
  if (!isReview.value) return props.locale
  return props.data.locale === 'en' ? 'en' : 'es'
})

const baseRecords = computed(() => normalizePreviewRecords(store.records))
const baseModel = computed(() => {
  void iconsVersion.value
  return buildPreviewModel(baseRecords.value)
})
const model = computed(() => {
  void iconsVersion.value
  const draft = {
    collection: props.collection,
    id: props.id,
    data: clonePlain(previewData.value) as Record<string, unknown>,
  }
  return props.collection === 'siteSections'
    ? previewSectionDraft(baseModel.value, baseRecords.value.siteSections, draft)
    : buildPreviewModel(baseRecords.value, draft)
})

const needsStackIcons = computed(() =>
  props.collection === 'technologies'
  || props.collection === 'stackGroups'
  || props.collection === 'experience'
  || props.collection === 'projects'
  || (props.collection === 'siteSections' && ['stack', 'ai', 'experience', 'projects'].includes(String(props.data.sectionId ?? props.data.slug ?? ''))))

const previewIssue = computed(() =>
  props.collection === 'projects' ? projectMediaIssue(props.data.media) : '')

function ensurePreviewIcons(needed: boolean) {
  if (!needed) return
  void loadPreviewTechIcons().then(() => { iconsVersion.value += 1 })
}

watch(needsStackIcons, ensurePreviewIcons)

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
    case 'siteSections':
      return sectionEditorTabs(sectionDefinition(props.data.sectionId ?? props.data.slug))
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
  <section ref="pane" class="admin-preview-pane flex min-h-0 flex-col border-line bg-section" aria-label="Vista previa del contenido">
    <header class="flex shrink-0 items-center gap-1.5 border-b border-line px-3 py-1.5">
      <span class="flex shrink-0 items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted" title="Vista previa">
        <UiIcon name="eye" :size="13" />
        <span class="admin-preview-title">Vista previa</span>
      </span>
      <div class="admin-preview-controls admin-scroll flex min-w-0 flex-1 items-center gap-2 overflow-x-auto">
        <div v-if="surfaces.length > 1" class="flex shrink-0 items-center gap-1" role="group" aria-label="Vista que se muestra">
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
        <div class="flex shrink-0 items-center gap-1" role="group" aria-label="Tema de la vista previa">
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
        <div class="admin-preview-width flex shrink-0 items-center gap-1" role="group" aria-label="Ancho de la vista previa">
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
          >Completo</button>
        </div>
      </div>
      <span class="shrink-0 border border-line px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted"><span class="sr-only">Vista previa en </span>{{ effectiveLocale.toUpperCase() }}</span>
      <button v-if="closable" type="button" class="admin-icon-btn shrink-0" aria-label="Cerrar vista previa" @click="emit('close')"><UiIcon name="x" :size="14" /></button>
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
          <p
            v-if="previewIssue"
            class="mb-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] leading-relaxed text-danger"
            role="status"
          >
            {{ previewIssue }}
          </p>
          <PreviewSurface
            :key="`${collection}:${id}:${selectedSurface}:${effectiveLocale}`"
            :model="model"
            :collection="collection"
            :collection-id="id"
            :data="previewData"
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
  container: preview / inline-size;
  height: calc(100dvh - 3.25rem - var(--admin-document-bar-h, 6.5rem));
  min-height: 12rem;
}

.admin-preview-controls {
  scrollbar-width: none;
}

.admin-preview-controls::-webkit-scrollbar {
  display: none;
}

@container preview (width < 26rem) {
  .admin-preview-title {
    display: none;
  }
}

@container preview (width < 30rem) {
  .admin-preview-width {
    display: none;
  }
  .admin-preview-stage--mobile {
    max-width: none;
    margin-inline: 0;
    border-inline: 0;
  }
}

.admin-preview-toggle {
  display: inline-flex;
  min-height: 1.85rem;
  align-items: center;
  justify-content: center;
  border: 1px solid var(--c-line);
  padding: 0.15rem 0.45rem;
  color: var(--c-muted);
  font-family: var(--font-mono);
  font-size: 11px;
  line-height: 1.2;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  white-space: nowrap;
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

@media (max-width: 767px), (pointer: coarse) {
  .admin-preview-toggle {
    min-height: 2.25rem;
    min-width: 2.25rem;
  }
}

@media (prefers-reduced-motion: reduce) {
  .admin-preview-toggle {
    transition: none;
  }
}
</style>
