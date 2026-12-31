<script setup lang="ts">
import { useAdminDraft } from '@/components/admin/lib/draftModel'
import { computed, ref, useId, watch } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { slugify } from '@/components/admin/lib/factories'
import { articlePublicPaths, isFutureSchedule } from '@/components/admin/lib/articles'
import { coverAspectStyle, effectiveAspectValue, parseAspectRatio } from '@/data/imageAspect'
import { isImageFit, type ImageFit } from '@/data/imageFit'
import { imagePreviewLabel } from '@/components/admin/lib/imageLabels'
import { asRecord, asString } from '@/components/admin/lib/shared'
import { formatDate } from '@/components/admin/lib/format'
import { copyWithNotice } from '@/components/admin/lib/clipboard'
import { useAdminLocale } from '@/components/admin/lib/locale'
import { useAdminStore } from '@/components/admin/lib/store'
import AdminFormSection from './AdminFormSection.vue'
import AdminSectionLinks from './AdminSectionLinks.vue'
import AdminDetailBlock from './AdminDetailBlock.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminSelect from '../fields/AdminSelect.vue'
import AdminToggle from '../fields/AdminToggle.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminMediaField from '../fields/AdminMediaField.vue'
import AdminAspectField from '../fields/AdminAspectField.vue'
import AdminBlocksEditor from '../fields/AdminBlocksEditor.vue'
import AdminDialog from '../ui/AdminDialog.vue'
import AdminPublicUrlBar from '../ui/AdminPublicUrlBar.vue'
import AdminSeoPreview from '../ui/AdminSeoPreview.vue'
import AdminTranslationStatus from '../ui/AdminTranslationStatus.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()
const draft = useAdminDraft()

const { locale, setLocale } = useAdminLocale()
const store = useAdminStore()
const confirmingRemove = ref<'es' | 'en' | null>(null)
const slugTouched = ref(Boolean(draft.slug))
const categoryListId = useId()
const statusDialog = ref<{ next: 'draft' | 'published'; title: string; description: string; confirm: string } | null>(null)

watch(locale, () => { confirmingRemove.value = null })

const statusOptions = [
  { value: 'draft', label: 'Borrador' },
  { value: 'published', label: 'Publicado' },
]

const translations = computed(() => draft.translations ?? {})
const translation = computed(() => {
  const entry = translations.value[locale.value]
  return entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : null
})
const translationLangs = computed(() => (['es', 'en'] as const).filter((lang) => {
  const entry = translations.value[lang]
  return Boolean(entry && typeof entry === 'object' && !Array.isArray(entry))
}))
const translationStatusItems = computed(() => (['es', 'en'] as const).map(lang => ({
  locale: lang,
  label: translationLangs.value.includes(lang) ? 'Disponible' : 'Falta',
  attention: !translationLangs.value.includes(lang),
})))
const publicationDate = computed(() => asString(draft.publishedAt))
const updateDate = computed(() => asString(draft.contentUpdatedAt))
const scheduledFuture = computed(() => draft.status === 'published' && isFutureSchedule(draft.scheduledFor))

const publicPaths = computed(() => articlePublicPaths(draft))
const primaryPublicPath = computed(() => publicPaths.value[0]?.path ?? '/blog/slug/')

const categories = computed(() => {
  const values = new Set<string>()
  for (const row of store.records.articles) {
    const entryTranslations = asRecord(asRecord(row.data).translations)
    for (const lang of ['es', 'en'] as const) {
      const category = asString(asRecord(entryTranslations[lang]).category).trim()
      if (category) values.add(category)
    }
  }
  return [...values].sort((a, b) => a.localeCompare(b, 'es'))
})

const cover = computed(() => {
  const value = draft.cover
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, any>
    : {}
})
const coverAlt = computed(() => {
  const value = cover.value.alt
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as { es?: string; en?: string }
    : {}
})

function editableCover(): Record<string, any> {
  if (!draft.cover || typeof draft.cover !== 'object' || Array.isArray(draft.cover)) {
    draft.cover = { src: '', alt: {} }
  }
  const record = draft.cover as Record<string, any>
  if (!record.alt || typeof record.alt !== 'object' || Array.isArray(record.alt)) record.alt = {}
  return record
}
const coverAltOpen = ref(false)
const coverAltVisible = computed(() =>
  Boolean(String(coverAlt.value.es ?? '').trim() || String(coverAlt.value.en ?? '').trim())
  || coverAltOpen.value
  || Boolean(props.errorFor('cover.alt') || props.errorFor('cover.alt.es') || props.errorFor('cover.alt.en')),
)

function addCoverAlt() {
  coverAltOpen.value = true
}

function onCoverAlt(value: { es?: string; en?: string }) {
  coverAltOpen.value = true
  editableCover().alt = value
}
const coverIsSvg = computed(() => String(cover.value.src ?? '').toLowerCase().endsWith('.svg'))
const coverFit = computed<ImageFit>(() => (isImageFit(cover.value.fit) ? cover.value.fit : 'cover'))
const coverPreviewRatio = computed(() => coverAspectStyle(cover.value)?.aspectRatio ?? '16 / 10')
const coverPreviewBadge = computed(() => imagePreviewLabel({
  aspect: cover.value.aspect,
  width: cover.value.width,
  height: cover.value.height,
  fit: coverFit.value,
  fallbackAspect: '16/10',
}))
const coverRatio = computed(() => {
  const width = Number(cover.value.width)
  const height = Number(cover.value.height)
  return width > 0 && height > 0 ? width / height : undefined
})
const socialCropNote = computed(() => {
  if (!cover.value.src) return null
  const ratio = parseAspectRatio(cover.value.aspect)
  const resolved = ratio
    ? ratio.width / ratio.height
    : coverRatio.value
  if (!resolved || Math.abs(resolved - 1.91) / 1.91 <= 0.25) return null
  const label = resolved >= 1
    ? `${resolved.toFixed(2)}:1`
    : `${(1 / resolved).toFixed(2)}:1 vertical`
  return {
    text: `Recorte social ~1.91:1 · actual ${label}`,
    detail: `Las tarjetas sociales recortan la portada a ~1.91:1. La proporción actual (${label}) puede perder los bordes; ajusta el foco para proteger el motivo principal.`,
  }
})

const seo = computed(() => (
  draft.seo && typeof draft.seo === 'object' && !Array.isArray(draft.seo)
    ? draft.seo as Record<string, any>
    : {}
))

function setSeo(key: 'title' | 'description', value: Record<string, string | undefined>) {
  if (!draft.seo || typeof draft.seo !== 'object' || Array.isArray(draft.seo)) draft.seo = {}
  draft.seo[key] = value
}
const seoTitle = computed(() => {
  const value = asRecord(seo.value.title)
  return asString(value[locale.value]).trim() || asString(asRecord(translation.value).title).trim() || 'Título del artículo'
})
const seoDescription = computed(() => {
  const value = asRecord(seo.value.description)
  return asString(value[locale.value]).trim() || asString(asRecord(translation.value).excerpt).trim() || 'El extracto del artículo se usará como descripción en buscadores y redes sociales.'
})
const seoImageNote = computed(() => (
  coverIsSvg.value
    ? 'Imagen social: se usará la predeterminada (portada SVG)'
    : cover.value.src
      ? 'Imagen social: portada del artículo'
      : 'Imagen social: pendiente de portada'
))

watch(() => asString(asRecord(translations.value.es).title) || asString(asRecord(translations.value.en).title), (title, previousTitle) => {
  if (!props.creating || slugTouched.value) return
  const previousSuggestion = slugify(previousTitle ?? '')
  if (draft.slug && draft.slug !== previousSuggestion) {
    slugTouched.value = true
    return
  }
  draft.slug = slugify(title)
}, { immediate: false })

function onIdInput(value: string | number) {
  slugTouched.value = true
  draft.slug = String(value)
}

async function copyPublicUrl(path: string) {
  if (!path) return
  await copyWithNotice(`${window.location.origin}${path}`, store.notify, {
    success: 'URL pública copiada.',
    error: 'No se pudo copiar la URL.',
  })
}

function onStatus(value: string) {
  if (value === draft.status) return
  if (value === 'published' && draft.status !== 'published') {
    const schedule = isFutureSchedule(draft.scheduledFor)
      ? ` El artículo quedará programado para publicarse el ${formatDate(draft.scheduledFor)} (UTC).`
      : ''
    statusDialog.value = {
      next: 'published',
      title: 'Publicar artículo',
      description: `Al guardar se marcará como publicado. La fecha de primera publicación quedará fijada y se conservará en ediciones posteriores.${schedule} Los cambios aparecerán en el sitio en la próxima publicación.`,
      confirm: 'Marcar como publicado',
    }
    return
  }
  if (value === 'draft' && draft.status === 'published' && !props.creating) {
    statusDialog.value = {
      next: 'draft',
      title: 'Volver a borrador',
      description: 'El artículo dejará de aparecer en el sitio en la próxima publicación. La fecha de primera publicación se conserva por si lo vuelves a publicar.',
      confirm: 'Volver a borrador',
    }
    return
  }
  draft.status = value
}

function confirmStatusChange() {
  if (!statusDialog.value) return
  draft.status = statusDialog.value.next
  statusDialog.value = null
}

function addTranslation(lang: 'es' | 'en', copyFrom?: 'es' | 'en') {
  const source = copyFrom ? translations.value[copyFrom] : null
  draft.translations ??= {} as Record<string, unknown>
  draft.translations[lang] = source
    ? JSON.parse(JSON.stringify(source)) as Record<string, unknown>
    : { title: '', excerpt: '', category: '', blocks: [{ type: 'paragraph', segments: [{ type: 'text', text: '' }] }] }
  setLocale(lang)
}

function removeTranslation(lang: 'es' | 'en') {
  if (translationLangs.value.length <= 1) return
  if (confirmingRemove.value !== lang) {
    confirmingRemove.value = lang
    return
  }
  delete draft.translations[lang]
  confirmingRemove.value = null
  setLocale(translationLangs.value[0] ?? 'es')
}

function onCoverUploaded(size: { width: number; height: number }) {
  const record = editableCover()
  const hadAspect = Boolean(record.aspect)
  record.width = size.width
  record.height = size.height
  if (!hadAspect) {
    record.aspect = effectiveAspectValue(undefined, size.width, size.height, '16/10')
  }
}

function setBlocks(next: Record<string, any>[]) {
  if (translation.value) translation.value.blocks = next
}

function onScheduleInput(event: Event) {
  const value = (event.target as HTMLInputElement).value
  if (value) draft.scheduledFor = value
  else delete draft.scheduledFor
}

function clearSchedule() {
  delete draft.scheduledFor
}
</script>

<template>
  <div>
    <AdminSectionLinks :sections="{ content: 'Contenido', cover: 'Portada', seo: 'SEO y redes', publication: 'Publicación' }" />
    <AdminFormSection id="content" tabindex="-1" aria-label="Contenido" title="Contenido">
      <AdminTranslationStatus :items="translationStatusItems" />
      <template v-if="translation">
        <div class="admin-with-property">
          <AdminField class="admin-field-title" label="Título" required :error="errorFor(`translations.${locale}.title`)">
            <AdminText :model-value="translation.title ?? ''" :maxlength="200" :invalid="Boolean(errorFor(`translations.${locale}.title`))" placeholder="Ej. Cómo diseñé el pipeline editorial" @update:model-value="translation.title = String($event)" />
          </AdminField>
          <AdminField class="admin-field-select" label="Categoría" required :error="errorFor(`translations.${locale}.category`)">
            <input
              :value="translation.category ?? ''"
              class="admin-control w-full text-[13px]"
              :class="errorFor(`translations.${locale}.category`) ? 'admin-control--invalid' : ''"
              :list="categoryListId"
              maxlength="60"
              placeholder="Ej. Arquitectura"
              autocomplete="off"
              @input="translation.category = ($event.target as HTMLInputElement).value"
            />
            <datalist :id="categoryListId">
              <option v-for="category in categories" :key="category" :value="category" />
            </datalist>
          </AdminField>
        </div>
        <AdminField label="Extracto" required :error="errorFor(`translations.${locale}.excerpt`)" hint="Se muestra en la tarjeta del blog y se usa como descripción SEO si no defines una en «SEO y redes».">
          <textarea :value="translation.excerpt ?? ''" rows="3" maxlength="600" class="admin-control w-full text-[13px]" :class="errorFor(`translations.${locale}.excerpt`) ? 'admin-control--invalid' : ''" placeholder="Resumen de 1–2 frases que explique de qué trata el artículo." @input="translation.excerpt = ($event.target as HTMLTextAreaElement).value" />
          <template #meta><span class="ml-auto text-[12px] font-normal tabular-nums text-muted">{{ String(translation.excerpt ?? '').length }}/600</span></template>
        </AdminField>
        <AdminPublicUrlBar :entries="publicPaths" />
        <div class="border-t border-line pt-3">
          <AdminBlocksEditor :blocks="Array.isArray(translation.blocks) ? translation.blocks : []" :lang="locale" :error-for="errorFor" :errors="errors" :prefix="`translations.${locale}.blocks`" @update:blocks="setBlocks" />
        </div>
        <div v-if="translationLangs.length > 1" class="flex justify-end">
          <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" @click="removeTranslation(locale)">
            {{ confirmingRemove === locale ? 'Confirmar eliminación' : `Quitar traducción ${locale.toUpperCase()}` }}
          </button>
        </div>
      </template>

      <div v-else class="border border-dashed border-line-strong/70 bg-page/35 p-6 text-center">
        <UiIcon name="languages" :size="22" class="mx-auto text-soft" />
        <p class="mt-2 font-display text-[15px] font-semibold text-ink">Falta la traducción {{ locale.toUpperCase() }}</p>
        <div class="mt-3 flex flex-wrap justify-center gap-2">
          <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="addTranslation(locale)"><UiIcon name="plus" :size="12" /> Crear traducción</button>
          <button v-if="translationLangs.length" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addTranslation(locale, translationLangs[0])"><UiIcon name="copy" :size="12" /> Copiar {{ translationLangs[0]!.toUpperCase() }}</button>
        </div>
      </div>
      <p v-if="errorFor('translations')" class="text-[12px] text-danger">{{ errorFor('translations') }}</p>
    </AdminFormSection>

    <AdminFormSection id="cover" tabindex="-1" title="Portada" hint="Imagen compartida entre idiomas.">
      <div class="admin-pair">
        <AdminMediaField
          label="Imagen principal"
          scope="articles"
          :model-value="cover.src ?? ''"
          required
          :error="errorFor('cover.src')"
          :preview-ratio="coverPreviewRatio"
          :preview-fit="coverFit"
          :preview-badge="coverPreviewBadge"
          :focus="cover.focus"
          :zoom="cover.zoom"
          editable-frame
          :intrinsic-width="cover.width"
          :intrinsic-height="cover.height"
          :recommended-width="1600"
          @update:model-value="cover.src = String($event)"
          @uploaded="onCoverUploaded"
          @update:focus="cover.focus = $event"
          @update:zoom="cover.zoom = $event"
        />
        <AdminMediaField
          label="Variante oscura"
          scope="articles"
          :model-value="cover.darkSrc ?? ''"
          optional
          :error="errorFor('cover.darkSrc')"
          :preview-ratio="coverPreviewRatio"
          :preview-fit="coverFit"
          :preview-badge="coverPreviewBadge"
          :focus="cover.darkFocus ?? cover.focus"
          :zoom="cover.darkZoom ?? cover.zoom"
          editable-frame
          :recommended-width="1600"
          :compare-ratio="coverRatio"
          @update:model-value="cover.darkSrc = String($event) || undefined"
          @update:focus="cover.darkFocus = $event"
          @update:zoom="cover.darkZoom = $event"
        />
      </div>
      <AdminAspectField
        :model-value="cover.aspect"
        :src="cover.src ?? ''"
        :dark-src="cover.darkSrc ?? ''"
        :width="cover.width"
        :height="cover.height"
        :fit="coverFit"
        allow-fit
        fit-label="Ajuste de la portada"
        fallback-aspect="16/10"
        label="Proporción de la portada"
        @update:model-value="cover.aspect = $event"
        @update:fit="cover.fit = $event"
      />
      <p v-if="coverIsSvg" class="flex items-center gap-1.5 text-[11px] leading-snug text-muted" title="Sube un PNG o JPEG si quieres controlar la tarjeta social.">
        <UiIcon name="triangle-exclamation-point" :size="12" class="shrink-0 text-soft" />
        SVG: las redes usarán la imagen social por defecto.
      </p>
      <p v-if="socialCropNote" class="flex items-center gap-1.5 text-[11px] leading-snug text-soft" role="note" :title="socialCropNote.detail">
        <UiIcon name="triangle-exclamation-point" :size="12" class="shrink-0" />
        {{ socialCropNote.text }}
        <span class="sr-only">: {{ socialCropNote.detail }}</span>
      </p>
      <div v-if="!coverAltVisible" class="admin-detail-add admin-detail-add--compact">
        <span class="admin-detail-add__label">Añadir</span>
        <div class="admin-inline-fields">
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addCoverAlt"><UiIcon name="plus" :size="12" /> Texto alternativo</button>
        </div>
      </div>
      <AdminDetailBlock v-else title="Texto alternativo" required :removable="false">
        <AdminLocalized
          label="Texto alternativo"
          hide-label
          :model-value="coverAlt"
          placeholder="Describe la imagen"
          required
          languages="one"
          :max="500"
          :es-error="errorFor('cover.alt.es')"
          :en-error="errorFor('cover.alt.en')"
          :group-error="errorFor('cover.alt')"
          @update:model-value="onCoverAlt"
        />
      </AdminDetailBlock>
    </AdminFormSection>

    <AdminFormSection id="seo" tabindex="-1" title="SEO y redes" hint="Opcional. Si lo dejas vacío se usan el título y el extracto del artículo.">
      <AdminLocalized label="Título SEO" :model-value="seo.title ?? {}" optional :max="200" :es-error="errorFor('seo.title.es')" :en-error="errorFor('seo.title.en')" :group-error="errorFor('seo.title')" @update:model-value="setSeo('title', $event)" />
      <AdminLocalized label="Descripción SEO" :model-value="seo.description ?? {}" optional multiline :rows="3" :max="400" :es-error="errorFor('seo.description.es')" :en-error="errorFor('seo.description.en')" :group-error="errorFor('seo.description')" @update:model-value="setSeo('description', $event)" />
      <AdminSeoPreview :path="primaryPublicPath" :title="seoTitle" :description="seoDescription" :image-note="seoImageNote" :lang="locale" />
      <p class="text-[12px] leading-relaxed text-muted">El título y la descripción SEO no cambian el título visible del artículo ni su extracto en el índice del blog.</p>
    </AdminFormSection>

    <AdminFormSection id="publication" tabindex="-1" title="Publicación" hint="Guardar no publica. El sitio público se actualiza al pulsar Publicar ahora o en la siguiente publicación automática (hasta 10 minutos).">
      <div class="admin-properties">
        <AdminField class="admin-field-select" label="Estado" required :error="errorFor('status')">
          <AdminSelect :model-value="draft.status ?? 'draft'" :options="statusOptions" :invalid="Boolean(errorFor('status'))" @update:model-value="onStatus" />
        </AdminField>
        <AdminToggle :model-value="Boolean(draft.featured)" label="Artículo destacado" @update:model-value="draft.featured = $event" />
      </div>
      <p class="text-[12px] leading-relaxed text-muted">
        La fecha de primera publicación se fija al publicar y se conserva aunque vuelvas a borrador. Un artículo en borrador no se publica hasta que lo marques como publicado y guardes.
      </p>
      <AdminField v-if="!publicationDate || creating || draft.status === 'draft'" group label="Programar publicación" optional :error="errorFor('scheduledFor')" hint="Indica una fecha futura (UTC) para que el artículo aparezca ese día. El artículo se publicará automáticamente.">
        <div class="flex flex-wrap items-center gap-2">
          <input
            type="date"
            class="admin-control w-full max-w-[12rem] text-[13px]"
            :value="draft.scheduledFor ?? ''"
            aria-label="Programar publicación"
            @input="onScheduleInput"
          />
          <button v-if="draft.scheduledFor" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="clearSchedule">Quitar programación</button>
        </div>
      </AdminField>
      <p v-if="scheduledFuture" class="flex items-center gap-2 border border-soft/30 bg-soft/[0.04] px-3 py-2 text-[12px] text-muted">
        <UiIcon name="calendar-days" :size="14" class="shrink-0 text-soft" />
        Programado para el {{ formatDate(draft.scheduledFor) }}. Hasta esa fecha no aparecerá en el blog público.
      </p>
      <AdminField v-if="creating" label="Slug" required :error="errorFor('slug')" :hint="primaryPublicPath">
        <AdminText :model-value="draft.slug ?? ''" mono :invalid="Boolean(errorFor('slug'))" placeholder="mi-articulo" @update:model-value="onIdInput" />
      </AdminField>
      <dl v-else class="flex flex-wrap gap-x-8 gap-y-3 text-[13px] text-ink">
        <div v-for="entry in publicPaths" :key="entry.locale">
          <dt class="text-muted">URL pública {{ entry.locale.toUpperCase() }}</dt>
          <dd class="flex items-center gap-2">
            <span class="font-mono">{{ entry.path }}</span>
            <button type="button" class="admin-icon-btn h-7 w-7" :aria-label="`Copiar URL pública ${entry.locale.toUpperCase()}`" :title="`Copiar URL pública ${entry.locale.toUpperCase()}`" @click="copyPublicUrl(entry.path)">
              <UiIcon name="copy" :size="12" />
            </button>
          </dd>
        </div>
        <div v-if="publicationDate"><dt class="text-muted">Primera publicación</dt><dd><time :datetime="publicationDate" class="uppercase">{{ formatDate(publicationDate) }}</time></dd></div>
        <div v-if="updateDate"><dt class="text-muted">Última edición</dt><dd><time :datetime="updateDate" class="uppercase">{{ formatDate(updateDate) }}</time></dd></div>
      </dl>
    </AdminFormSection>

    <AdminDialog :open="Boolean(statusDialog)" :title="statusDialog?.title ?? ''" :description="statusDialog?.description ?? ''" size="sm" @close="statusDialog = null">
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="statusDialog = null">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="confirmStatusChange">{{ statusDialog?.confirm }}</button>
      </template>
    </AdminDialog>
  </div>
</template>
