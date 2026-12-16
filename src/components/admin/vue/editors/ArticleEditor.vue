<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { slugify } from '@/components/admin/lib/factories'
import { asRecord, asString } from '@/components/admin/lib/shared'
import { formatDate } from '@/components/admin/lib/format'
import { useAdminLocale } from '@/components/admin/lib/locale'
import AdminFormSection from './AdminFormSection.vue'
import AdminSectionLinks from './AdminSectionLinks.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminSelect from '../fields/AdminSelect.vue'
import AdminToggle from '../fields/AdminToggle.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminMediaField from '../fields/AdminMediaField.vue'
import AdminBlocksEditor from '../fields/AdminBlocksEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

const { locale, setLocale } = useAdminLocale()
const confirmingRemove = ref<'es' | 'en' | null>(null)
const slugTouched = ref(Boolean(props.draft.slug))

watch(locale, () => { confirmingRemove.value = null })

const statusOptions = [
  { value: 'draft', label: 'Borrador' },
  { value: 'published', label: 'Publicado' },
]

const translations = computed(() => props.draft.translations ?? {})
const translation = computed(() => {
  const entry = translations.value[locale.value]
  return entry && typeof entry === 'object' && !Array.isArray(entry) ? entry : null
})
const translationLangs = computed(() => (['es', 'en'] as const).filter((lang) => {
  const entry = translations.value[lang]
  return Boolean(entry && typeof entry === 'object' && !Array.isArray(entry))
}))
const publicationDate = computed(() => asString(props.draft.publishedAt))
const updateDate = computed(() => asString(props.draft.contentUpdatedAt))

const cover = computed(() => {
  if (!props.draft.cover || typeof props.draft.cover !== 'object') props.draft.cover = { src: '', alt: { es: '', en: '' } }
  return props.draft.cover as Record<string, any>
})
const coverAlt = computed(() => {
  if (!cover.value.alt || typeof cover.value.alt !== 'object') cover.value.alt = { es: '', en: '' }
  return cover.value.alt as { es?: string; en?: string }
})
const dimensionsOpen = computed(() => cover.value.width !== undefined || cover.value.height !== undefined)

watch(() => asString(asRecord(translations.value.es).title) || asString(asRecord(translations.value.en).title), (title, previousTitle) => {
  if (!props.creating || slugTouched.value) return
  // Advanced JSON can supply an explicit slug alongside the title.
  const previousSuggestion = slugify(previousTitle ?? '')
  if (props.draft.slug && props.draft.slug !== previousSuggestion) {
    slugTouched.value = true
    return
  }
  props.draft.slug = slugify(title)
}, { immediate: false })

function onIdInput(value: string | number) {
  slugTouched.value = true
  props.draft.slug = String(value)
}

function onStatus(value: string) {
  props.draft.status = value
}

function addTranslation(lang: 'es' | 'en', copyFrom?: 'es' | 'en') {
  const source = copyFrom ? translations.value[copyFrom] : null
  props.draft.translations ??= {} as Record<string, unknown>
  props.draft.translations[lang] = source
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
  delete props.draft.translations[lang]
  confirmingRemove.value = null
  setLocale(translationLangs.value[0] ?? 'es')
}

function addDimensions() {
  cover.value.width = 1600
  cover.value.height = 1000
}
function removeDimensions() {
  delete cover.value.width
  delete cover.value.height
}

</script>

<template>
  <div>
    <AdminSectionLinks :sections="{ content: 'Contenido', cover: 'Portada', publication: 'Publicación' }" />
    <AdminFormSection id="content" tabindex="-1" aria-label="Contenido" title="Contenido">
      <div class="flex flex-wrap items-center gap-2" role="status" aria-label="Estado de traducciones">
        <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Traducciones</span>
        <span
          v-for="lang in (['es', 'en'] as const)"
          :key="lang"
          class="border px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em]"
          :class="translationLangs.includes(lang) ? 'border-line text-muted' : 'border-soft/40 bg-soft/[0.05] text-soft'"
        >{{ lang.toUpperCase() }} · {{ translationLangs.includes(lang) ? 'Disponible' : 'Falta' }}</span>
      </div>
      <template v-if="translation">
        <div class="admin-with-property">
          <AdminField class="admin-field-title" label="Título" required :error="errorFor(`translations.${locale}.title`)">
            <AdminText :model-value="translation.title ?? ''" :maxlength="200" :invalid="Boolean(errorFor(`translations.${locale}.title`))" @update:model-value="translation.title = String($event)" />
          </AdminField>
          <AdminField class="admin-field-select" label="Categoría" required :error="errorFor(`translations.${locale}.category`)">
            <AdminText :model-value="translation.category ?? ''" :maxlength="60" :invalid="Boolean(errorFor(`translations.${locale}.category`))" @update:model-value="translation.category = String($event)" />
          </AdminField>
        </div>
        <AdminField label="Extracto" required :error="errorFor(`translations.${locale}.excerpt`)">
          <textarea :value="translation.excerpt ?? ''" rows="3" maxlength="600" class="admin-control w-full text-[13px]" :class="errorFor(`translations.${locale}.excerpt`) ? 'admin-control--invalid' : ''" @input="translation.excerpt = ($event.target as HTMLTextAreaElement).value" />
          <template #meta><span class="ml-auto text-[12px] font-normal tabular-nums text-muted">{{ String(translation.excerpt ?? '').length }}/600</span></template>
        </AdminField>
        <div class="border-t border-line pt-3">
          <AdminBlocksEditor :blocks="Array.isArray(translation.blocks) ? translation.blocks : []" :lang="locale" :error-for="errorFor" :errors="errors" :prefix="`translations.${locale}.blocks`" />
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
        <AdminMediaField label="Imagen principal" scope="articles" :model-value="cover.src ?? ''" required :error="errorFor('cover.src')" @update:model-value="cover.src = String($event)" @uploaded="cover.width = $event.width; cover.height = $event.height" />
        <AdminMediaField label="Variante oscura" scope="articles" :model-value="cover.darkSrc ?? ''" optional :error="errorFor('cover.darkSrc')" @update:model-value="cover.darkSrc = String($event) || undefined" />
      </div>
      <AdminLocalized label="Texto alternativo" :model-value="coverAlt" required languages="one" :es-error="errorFor('cover.alt.es')" :en-error="errorFor('cover.alt.en')" :group-error="errorFor('cover.alt')" @update:model-value="cover.alt = $event" />
      <div v-if="dimensionsOpen" class="admin-inline-fields">
        <AdminField label="Ancho (px)" required :error="errorFor('cover.width')"><AdminText :model-value="cover.width ?? ''" numeric type="number" @update:model-value="cover.width = Number($event) || undefined" /></AdminField>
        <AdminField label="Alto (px)" required :error="errorFor('cover.height')"><AdminText :model-value="cover.height ?? ''" numeric type="number" @update:model-value="cover.height = Number($event) || undefined" /></AdminField>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end" @click="removeDimensions">Quitar dimensiones</button>
      </div>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addDimensions"><UiIcon name="plus" :size="12" /> Añadir dimensiones</button>
    </AdminFormSection>

    <AdminFormSection id="publication" tabindex="-1" title="Publicación">
      <div class="admin-properties">
        <AdminField class="admin-field-select" label="Estado" required :error="errorFor('status')">
          <AdminSelect :model-value="draft.status ?? 'draft'" :options="statusOptions" :invalid="Boolean(errorFor('status'))" @update:model-value="onStatus" />
        </AdminField>
        <AdminToggle :model-value="Boolean(draft.featured)" label="Artículo destacado" @update:model-value="draft.featured = $event" />
      </div>
      <AdminField v-if="creating" label="Slug" required :error="errorFor('slug')" :hint="`/blog/${draft.slug || 'slug'}/`">
        <AdminText :model-value="draft.slug ?? ''" mono :invalid="Boolean(errorFor('slug'))" @update:model-value="onIdInput" />
      </AdminField>
      <dl v-else class="flex flex-wrap gap-x-8 gap-y-3 text-[13px] text-ink">
        <div><dt class="text-muted">URL pública</dt><dd class="font-mono">/blog/{{ draft.slug }}/</dd></div>
        <div v-if="publicationDate"><dt class="text-muted">Primera publicación</dt><dd><time :datetime="publicationDate">{{ formatDate(publicationDate) }}</time></dd></div>
        <div v-if="updateDate"><dt class="text-muted">Última edición</dt><dd><time :datetime="updateDate">{{ formatDate(updateDate) }}</time></dd></div>
      </dl>
    </AdminFormSection>
  </div>
</template>
