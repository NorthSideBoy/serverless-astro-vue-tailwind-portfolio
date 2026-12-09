<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { slugify } from '@/components/admin/lib/factories'
import { asRecord, asString } from '@/components/admin/lib/shared'
import { languageLabel, useAdminLocale } from '@/components/admin/lib/locale'
import AdminFormSection from './AdminFormSection.vue'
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
const slugTouched = ref(Boolean(props.draft.id))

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

const cover = computed(() => {
  if (!props.draft.cover || typeof props.draft.cover !== 'object') props.draft.cover = { src: '', alt: { es: '', en: '' } }
  return props.draft.cover as Record<string, any>
})
const coverAlt = computed(() => {
  if (!cover.value.alt || typeof cover.value.alt !== 'object') cover.value.alt = { es: '', en: '' }
  return cover.value.alt as { es?: string; en?: string }
})
const dimensionsOpen = computed(() => cover.value.width !== undefined || cover.value.height !== undefined)

watch(() => asString(asRecord(translations.value[locale.value]).title), (title, previousTitle) => {
  if (!props.creating || slugTouched.value) return
  // Advanced JSON may set an explicit ID and title in the same update. Never
  // replace that ID with a suggestion merely because the title changed.
  const previousSuggestion = slugify(previousTitle ?? '')
  if (props.draft.id && props.draft.id !== previousSuggestion) {
    slugTouched.value = true
    return
  }
  props.draft.id = slugify(title)
}, { immediate: false })

function onIdInput(value: string | number) {
  slugTouched.value = true
  props.draft.id = String(value)
}

function onStatus(value: string) {
  props.draft.status = value
  if (value === 'published' && !props.draft.publishedAt) props.draft.publishedAt = new Date().toISOString().slice(0, 10)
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
  <div class="space-y-3">
    <AdminFormSection index="01" title="Ficha editorial" hint="Estado, fechas y portada. Guardar no publica al instante.">
      <div class="grid gap-2 md:grid-cols-[minmax(0,1fr)_10rem]">
        <AdminField label="Identificador / slug" required :error="errorFor('id')" :hint="creating ? `URL pública: /blog/${draft.id || 'slug'}/` : 'El identificador y la URL pública no se pueden cambiar.'">
          <AdminText :model-value="draft.id ?? ''" mono :disabled="!creating" :invalid="Boolean(errorFor('id'))" @update:model-value="onIdInput" />
        </AdminField>
        <AdminField label="Estado" required :error="errorFor('status')">
          <AdminSelect :model-value="draft.status ?? 'draft'" :options="statusOptions" :invalid="Boolean(errorFor('status'))" @update:model-value="onStatus" />
        </AdminField>
      </div>
      <div class="grid gap-2 md:grid-cols-2">
        <AdminField label="Fecha de publicación" :required="draft.status === 'published'" :optional="draft.status !== 'published'" :error="errorFor('publishedAt')" hint="Obligatoria al publicar; puede quedar vacía en un borrador.">
          <input type="date" class="admin-control w-full text-[13px]" :class="errorFor('publishedAt') ? 'admin-control--invalid' : ''" :value="draft.publishedAt ?? ''" @input="draft.publishedAt = ($event.target as HTMLInputElement).value || undefined" />
        </AdminField>
        <AdminField label="Última actualización" hint="Se actualiza automáticamente al guardar.">
          <p class="admin-control flex items-center text-[13px] text-muted">{{ draft.updatedAt || 'Se asignará al guardar' }}</p>
        </AdminField>
      </div>
      <AdminToggle :model-value="Boolean(draft.featured)" label="Artículo destacado" hint="Aparece marcado como destacado en el blog y la portada." @update:model-value="draft.featured = $event" />
    </AdminFormSection>

    <AdminFormSection index="02" title="Portada" hint="La portada pertenece al artículo, no a una traducción concreta.">
      <div class="grid gap-2 md:grid-cols-2">
        <AdminMediaField label="Imagen principal" scope="articles" :model-value="cover.src ?? ''" required :error="errorFor('cover.src')" @update:model-value="cover.src = String($event)" @uploaded="cover.width = $event.width; cover.height = $event.height" />
        <AdminMediaField label="Variante oscura" scope="articles" :model-value="cover.darkSrc ?? ''" optional hint="Si se omite, se usa la imagen principal." :error="errorFor('cover.darkSrc')" @update:model-value="cover.darkSrc = String($event) || undefined" />
      </div>
      <AdminLocalized label="Texto alternativo" :model-value="coverAlt" required languages="one" hint="Rellena al menos un idioma; no hace falta completar los dos." :es-error="errorFor('cover.alt.es')" :en-error="errorFor('cover.alt.en')" :group-error="errorFor('cover.alt')" @update:model-value="cover.alt = $event" />
      <div v-if="dimensionsOpen" class="grid gap-2 md:grid-cols-[1fr_1fr_auto]">
        <AdminField label="Ancho" requirement="conditional" requirement-detail="ambos o ninguno"><AdminText :model-value="cover.width ?? ''" numeric type="number" @update:model-value="cover.width = Number($event) || undefined" /></AdminField>
        <AdminField label="Alto" requirement="conditional" requirement-detail="ambos o ninguno"><AdminText :model-value="cover.height ?? ''" numeric type="number" @update:model-value="cover.height = Number($event) || undefined" /></AdminField>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end" @click="removeDimensions">Quitar dimensiones</button>
      </div>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addDimensions"><UiIcon name="plus" :size="12" /> Añadir dimensiones</button>
      <p v-if="errorFor('cover.width') || errorFor('cover.height')" class="text-[12px] text-danger">{{ errorFor('cover.width') || errorFor('cover.height') }}</p>
    </AdminFormSection>

    <AdminFormSection index="03" title="Traducciones" hint="Cada idioma es una versión completa: título, extracto, categoría y bloques. Cambia el idioma en el selector superior." requirement="required" requirement-detail="al menos una traducción completa">
      <div class="flex flex-wrap items-center gap-2 border-b border-line pb-2">
        <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Traducción {{ languageLabel(locale) }}</p>
        <span v-if="!translations[locale]" class="border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-danger">vacía</span>
        <span v-else-if="translationLangs.length === 1" class="border border-line px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">Solo {{ translationLangs[0]!.toUpperCase() }}</span>
        <span class="flex-1" />
        <button v-if="!translations[locale] && translationLangs.length" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addTranslation(locale, translationLangs[0])"><UiIcon name="copy" :size="12" /> Copiar {{ translationLangs[0]!.toUpperCase() }}</button>
      </div>

      <template v-if="translation">
        <div class="grid gap-2 md:grid-cols-[minmax(0,1fr)_10rem]">
          <AdminField label="Título" required :error="errorFor(`translations.${locale}.title`)">
            <AdminText :model-value="translation.title ?? ''" :maxlength="200" :invalid="Boolean(errorFor(`translations.${locale}.title`))" @update:model-value="translation.title = String($event)" />
          </AdminField>
          <AdminField label="Categoría" required :error="errorFor(`translations.${locale}.category`)">
            <AdminText :model-value="translation.category ?? ''" :maxlength="60" :invalid="Boolean(errorFor(`translations.${locale}.category`))" @update:model-value="translation.category = String($event)" />
          </AdminField>
        </div>
        <AdminField label="Extracto" required :error="errorFor(`translations.${locale}.excerpt`)" hint="Resumen que aparece bajo el título y en el índice del blog.">
          <textarea :value="translation.excerpt ?? ''" rows="3" maxlength="600" class="admin-control w-full text-[13px]" :class="errorFor(`translations.${locale}.excerpt`) ? 'admin-control--invalid' : ''" @input="translation.excerpt = ($event.target as HTMLTextAreaElement).value" />
          <span class="mt-1 block text-right font-mono text-[10px] text-muted">{{ String(translation.excerpt ?? '').length }}/600</span>
        </AdminField>
        <div class="border-t border-line pt-3">
          <AdminBlocksEditor :blocks="Array.isArray(translation.blocks) ? translation.blocks : []" :lang="locale" :error-for="errorFor" :prefix="`translations.${locale}.blocks`" />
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
        <p class="mt-1 text-[12px] text-muted">El artículo necesita al menos una traducción. Puedes empezar en blanco o copiar la otra versión.</p>
        <div class="mt-3 flex flex-wrap justify-center gap-2">
          <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="addTranslation(locale)"><UiIcon name="plus" :size="12" /> Crear traducción</button>
          <button v-if="translationLangs.length" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addTranslation(locale, translationLangs[0])"><UiIcon name="copy" :size="12" /> Copiar {{ translationLangs[0]!.toUpperCase() }}</button>
        </div>
      </div>
      <p v-if="errorFor('translations')" class="text-[12px] text-danger">{{ errorFor('translations') }}</p>
    </AdminFormSection>
  </div>
</template>
