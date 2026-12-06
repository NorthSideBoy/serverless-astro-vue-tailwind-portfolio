<script setup lang="ts">
import { computed } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { siteSectionLabels } from '@/components/admin/lib/collections'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

const sectionId = computed(() => String(props.draft.id ?? ''))
const sectionMeta = computed(() => siteSectionLabels[sectionId.value] ?? { label: sectionId.value, hint: '', index: '—' })
const noteRequired = computed(() => sectionId.value === 'stack')
const moreRequired = computed(() => sectionId.value === 'projects')
const indexRequired = computed(() => sectionId.value === 'projects' || sectionId.value === 'blog')
const isBlog = computed(() => sectionId.value === 'blog')

const author = computed<Record<string, any> | null>(() => {
  if (!isBlog.value) return null
  if (!props.draft.author || typeof props.draft.author !== 'object') {
    props.draft.author = { name: '', initials: '', note: { es: '', en: '' } }
  }
  props.draft.author.note ??= { es: '', en: '' }
  return props.draft.author as Record<string, any>
})

const authorNote = computed({
  get: () => ({
    es: String(author.value?.note?.es ?? ''),
    en: String(author.value?.note?.en ?? ''),
  }),
  set: (value: { es?: string; en?: string }) => {
    if (!author.value) return
    author.value.note = { es: value.es ?? '', en: value.en ?? '' }
  },
})

function initialsFromName() {
  if (!author.value) return
  author.value.initials = String(author.value.name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

function read(locale: 'es' | 'en', path: string): string {
  let current: any = props.draft.copy?.[locale]
  for (const part of path.split('.')) {
    if (!current || typeof current !== 'object') return ''
    current = current[part]
  }
  return typeof current === 'string' ? current : ''
}

function write(locale: 'es' | 'en', path: string, value: string) {
  const parts = path.split('.')
  let current: any = props.draft.copy?.[locale]
  if (!current) return
  for (const part of parts.slice(0, -1)) {
    current[part] ??= {}
    current = current[part]
  }
  current[parts.at(-1)!] = value
}

function pair(path: string) {
  return computed({
    get: () => ({ es: read('es', path), en: read('en', path) }),
    set: (value: { es?: string; en?: string }) => {
      write('es', path, value.es ?? '')
      write('en', path, value.en ?? '')
    },
  })
}

const eyebrow = pair('eyebrow')
const title = pair('title')
const lead = pair('lead')
const note = pair('note')
const moreEyebrow = pair('moreEyebrow')
const moreTitle = pair('moreTitle')
const moreLead = pair('moreLead')
const indexTitle = pair('index.title')
const indexLead = pair('index.lead')
const indexMetaTitle = pair('index.meta.title')
const indexMetaDescription = pair('index.meta.description')

const hasNote = computed(() => props.draft.copy?.es?.note !== undefined || props.draft.copy?.en?.note !== undefined)
const hasMore = computed(() => props.draft.copy?.es?.moreEyebrow !== undefined || props.draft.copy?.en?.moreEyebrow !== undefined)
const hasIndex = computed(() => Boolean(props.draft.copy?.es?.index || props.draft.copy?.en?.index))

function addNote() {
  for (const locale of ['es', 'en'] as const) props.draft.copy[locale].note ??= ''
}
function removeNote() {
  if (noteRequired.value) return
  for (const locale of ['es', 'en'] as const) delete props.draft.copy[locale].note
}
function addMore() {
  for (const locale of ['es', 'en'] as const) {
    const copy = props.draft.copy[locale]
    copy.moreEyebrow ??= ''
    copy.moreTitle ??= ''
    copy.moreLead ??= ''
  }
}
function removeMore() {
  if (moreRequired.value) return
  for (const locale of ['es', 'en'] as const) {
    const copy = props.draft.copy[locale]
    delete copy.moreEyebrow
    delete copy.moreTitle
    delete copy.moreLead
  }
}
function addIndex() {
  for (const locale of ['es', 'en'] as const) {
    const copy = props.draft.copy[locale]
    copy.index ??= { title: '', lead: '', meta: { title: '', description: '' } }
    copy.index.meta ??= { title: '', description: '' }
  }
}
function removeIndex() {
  if (indexRequired.value) return
  for (const locale of ['es', 'en'] as const) delete props.draft.copy[locale].index
}
</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Encabezado" :hint="sectionMeta.hint">
      <div class="border border-line bg-sunken/35 px-3 py-2.5">
        <p class="admin-section-label">Sección fija</p>
        <p class="mt-1 font-display text-[16px] font-semibold text-ink">{{ sectionMeta.label }}</p>
        <p class="mt-0.5 font-mono text-[10px] text-muted">id: {{ sectionId }}</p>
      </div>
      <AdminLocalized label="Antetítulo" :model-value="eyebrow" required :es-error="errorFor('copy.es.eyebrow')" :en-error="errorFor('copy.en.eyebrow')" @update:model-value="eyebrow = $event" />
      <AdminLocalized label="Título" :model-value="title" required :es-error="errorFor('copy.es.title')" :en-error="errorFor('copy.en.title')" @update:model-value="title = $event" />
      <AdminLocalized label="Entradilla" :model-value="lead" multiline :rows="3" required :es-error="errorFor('copy.es.lead')" :en-error="errorFor('copy.en.lead')" @update:model-value="lead = $event" />
    </AdminFormSection>

    <AdminFormSection index="02" title="Nota" :hint="noteRequired ? 'Obligatoria para el capítulo de Stack.' : 'Opcional. Añade una nota de cierre al capítulo.'">
      <template v-if="hasNote">
        <AdminLocalized label="Nota" :model-value="note" multiline :rows="3" :required="noteRequired" :optional="!noteRequired" :es-error="errorFor('copy.es.note')" :en-error="errorFor('copy.en.note')" @update:model-value="note = $event" />
        <button v-if="!noteRequired" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeNote">Quitar nota</button>
      </template>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addNote"><UiIcon name="plus" :size="12" /> {{ noteRequired ? 'Añadir nota (requerida)' : 'Añadir nota' }}</button>
    </AdminFormSection>

    <AdminFormSection index="03" title="Bloque «ver más»" :hint="moreRequired ? 'Obligatorio para el capítulo de Proyectos.' : 'Opcional. Texto que invita a abrir el índice.'">
      <template v-if="hasMore">
        <AdminLocalized label="Antetítulo" :model-value="moreEyebrow" :required="moreRequired" :optional="!moreRequired" :es-error="errorFor('copy.es.moreEyebrow')" :en-error="errorFor('copy.en.moreEyebrow')" @update:model-value="moreEyebrow = $event" />
        <AdminLocalized label="Título" :model-value="moreTitle" :required="moreRequired" :optional="!moreRequired" :es-error="errorFor('copy.es.moreTitle')" :en-error="errorFor('copy.en.moreTitle')" @update:model-value="moreTitle = $event" />
        <AdminLocalized label="Entradilla" :model-value="moreLead" multiline :rows="2" :required="moreRequired" :optional="!moreRequired" :es-error="errorFor('copy.es.moreLead')" :en-error="errorFor('copy.en.moreLead')" @update:model-value="moreLead = $event" />
        <button v-if="!moreRequired" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeMore">Quitar bloque</button>
      </template>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addMore"><UiIcon name="plus" :size="12" /> {{ moreRequired ? 'Añadir bloque (requerido)' : 'Añadir bloque' }}</button>
    </AdminFormSection>

    <AdminFormSection index="04" title="Índice" :hint="indexRequired ? 'Obligatorio para Proyectos y Blog.' : 'Opcional. Textos de la página índice.'">
      <template v-if="hasIndex">
        <AdminLocalized label="Título del índice" :model-value="indexTitle" :required="indexRequired" :optional="!indexRequired" :es-error="errorFor('copy.es.index.title')" :en-error="errorFor('copy.en.index.title')" @update:model-value="indexTitle = $event" />
        <AdminLocalized label="Entradilla del índice" :model-value="indexLead" multiline :rows="2" :required="indexRequired" :optional="!indexRequired" :es-error="errorFor('copy.es.index.lead')" :en-error="errorFor('copy.en.index.lead')" @update:model-value="indexLead = $event" />
        <AdminLocalized label="Título de metadatos" :model-value="indexMetaTitle" :required="indexRequired" :optional="!indexRequired" :es-error="errorFor('copy.es.index.meta.title')" :en-error="errorFor('copy.en.index.meta.title')" @update:model-value="indexMetaTitle = $event" />
        <AdminLocalized label="Descripción de metadatos" :model-value="indexMetaDescription" multiline :rows="2" :required="indexRequired" :optional="!indexRequired" :es-error="errorFor('copy.es.index.meta.description')" :en-error="errorFor('copy.en.index.meta.description')" @update:model-value="indexMetaDescription = $event" />
        <button v-if="!indexRequired" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeIndex">Quitar índice</button>
      </template>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addIndex"><UiIcon name="plus" :size="12" /> {{ indexRequired ? 'Añadir índice (requerido)' : 'Añadir índice' }}</button>
    </AdminFormSection>

    <AdminFormSection v-if="isBlog && author" index="05" title="Firma del autor" hint="Nombre, iniciales y nota que cierran cada artículo. Sin llamada a la acción.">
      <div class="grid gap-2 md:grid-cols-[minmax(0,1fr)_8rem_10rem]">
        <AdminField label="Nombre" required :error="errorFor('author.name')">
          <AdminText :model-value="author.name ?? ''" :invalid="Boolean(errorFor('author.name'))" @update:model-value="author.name = String($event)" />
        </AdminField>
        <AdminField label="Iniciales" required :error="errorFor('author.initials')">
          <AdminText :model-value="author.initials ?? ''" :maxlength="4" :invalid="Boolean(errorFor('author.initials'))" @update:model-value="author.initials = String($event)" />
        </AdminField>
        <div class="self-end pb-0.5">
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm w-full" @click="initialsFromName"><UiIcon name="pencil" :size="12" /> Generar iniciales</button>
        </div>
      </div>
      <AdminLocalized label="Nota biográfica" :model-value="authorNote" multiline :rows="4" required :es-error="errorFor('author.note.es')" :en-error="errorFor('author.note.en')" @update:model-value="authorNote = $event" />
    </AdminFormSection>
  </div>
</template>
