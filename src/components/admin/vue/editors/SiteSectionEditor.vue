<script setup lang="ts">
import { useAdminDraft } from '@/components/admin/lib/draftModel'
import { sectionSurfaceKey } from '@/components/admin/lib/context'
import { computed, inject, nextTick, ref } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import type { SectionDefinition, SectionField, SectionGroup } from '@/data/sections/definitions'
import { sectionDefinition, sectionEditorTabs } from '@/data/sections/definitions'
import { sectionCopySchemas } from '@/data/schemas/siteSection'
import { currentPublicPath, sectionText, type ModuleKey } from '@/components/admin/lib/collections'
import type { SectionInlineNode } from '@/data/schemas/sectionProse'
import type { InlineNode } from '@/data/schemas/article'
import { languageLabel, useAdminLocale } from '@/components/admin/lib/locale'
import AdminFormSection from './AdminFormSection.vue'
import AdminSectionLinks from './AdminSectionLinks.vue'
import SectionSources from './SectionSources.vue'
import AdminPublicUrlBar from '../ui/AdminPublicUrlBar.vue'
import AdminSeoPreview from '../ui/AdminSeoPreview.vue'
import AdminTranslationStatus from '../ui/AdminTranslationStatus.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import AdminMediaField from '../fields/AdminMediaField.vue'
import AdminField from '../fields/AdminField.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminListEditor from '../fields/AdminListEditor.vue'
import AdminObjectListEditor from '../fields/AdminObjectListEditor.vue'
import AdminInlineEditor from '../fields/AdminInlineEditor.vue'
import AdminBlocksEditor from '../fields/AdminBlocksEditor.vue'

const proseBlockTypes = ['paragraph', 'list', 'quote', 'callout', 'divider'] as const

const props = defineProps<{
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()
const draft = useAdminDraft()

const { locale } = useAdminLocale()
const emit = defineEmits<{ navigate: [module: ModuleKey, id: string | null] }>()
const definition = computed<SectionDefinition | null>(() => sectionDefinition(draft.sectionId))
const surface = inject(sectionSurfaceKey, ref('home'))
const tabs = computed(() => sectionEditorTabs(definition.value))
const other = computed(() => locale.value === 'es' ? 'en' : 'es')
const groups = computed(() => definition.value?.groups.filter(group =>
  (group.surface === 'index' ? definition.value?.id : group.surface ?? 'home') === surface.value) ?? [])
const links = computed(() => Object.fromEntries(groups.value.map((group, i) => [`copy-group-${i}`, group.title])))
const comparing = ref(false)
const editing = ref(new Set<string>())
const translationState = computed(() => {
  const schema = definition.value && sectionCopySchemas[definition.value.id]
  return (['es', 'en'] as const).map(lang => {
    const result = schema?.safeParse(draft.copy[lang])
    const count = result?.error?.issues.length ?? 0
    return { locale: lang, label: count ? `${count} por revisar` : 'Completo', attention: count > 0 }
  })
})
const publicPaths = computed(() => (['es', 'en'] as const).map(lang => ({
  locale: lang,
  path: currentPublicPath('siteSections', {
    id: String(draft.id ?? draft.sectionId ?? ''),
    data: draft,
  }, lang, surface.value) ?? '',
})).filter(entry => entry.path))
const seoPreview = computed(() => {
  const id = definition.value?.id
  if (surface.value !== 'seo' || (id !== 'projects' && id !== 'blog' && id !== 'reviews')) return null
  const lang = locale.value
  return {
    path: currentPublicPath('siteSections', {
      id: String(draft.id ?? draft.sectionId ?? ''),
      data: draft,
    }, lang, surface.value) ?? '',
    title: read(lang, 'index.meta.title') || read(lang, 'index.title'),
    description: read(lang, 'index.meta.description') || sectionText(readRaw(lang, 'index.lead')),
  }
})

function reference(raw: unknown): string {
  if (typeof raw === 'string') return raw
  if (Array.isArray(raw)) {
    if (raw.every(node => ['text','break','link'].includes(node?.type))) return sectionText(raw)
    return raw.map(reference).filter(Boolean).join(' · ')
  }
  if (!raw || typeof raw !== 'object') return ''
  const record = raw as Record<string, unknown>
  if (record.type === 'text' || record.type === 'link') return sectionText(record)
  if (record.segments) return sectionText(record.segments)
  return Object.entries(record).filter(([key]) => !['type','icon','tone'].includes(key)).map(([,value]) => reference(value)).filter(Boolean).join(' · ')
}

function visible(field: SectionField, path: string) {
  if (!field.optional || ['pdf','localized-object-list','localized-list'].includes(field.type)) return true
  return Boolean(readRaw(locale.value, path)?.length || editing.value.has(`${locale.value}.${path}`)
    || props.errorFor(`copy.${locale.value}.${path}`))
}
async function begin(path: string) {
  const id = `${locale.value}.${path}`
  editing.value.add(id)
  await nextTick()
  document.querySelector<HTMLElement>(`[data-copy-path="copy.${id}"] :is(input,textarea,[contenteditable])`)?.focus()
}
async function clearOptional(path: string, field: SectionField) {
  const id = `${locale.value}.${path}`
  writeRaw(locale.value, path, field.type === 'localized-rich-text' ? [] : '')
  editing.value.delete(id)
  if (hidden(path)) toggleHidden(path, locale.value)
  await nextTick()
  document.querySelector<HTMLElement>(`[data-copy-path="copy.${id}"] button`)?.focus()
}
function visibilityKey(path: string) {
  return path === 'cvFile' ? 'cv' : path
}
function hidden(path: string, lang = locale.value) {
  return draft.copy[lang].hidden?.includes(visibilityKey(path))
}
function toggleHidden(path: string, lang: 'es' | 'en') {
  const key = visibilityKey(path)
  const target = draft.copy[lang]
  const values = new Set(target.hidden ?? [])
  if (!values.delete(key)) values.add(key)
  target.hidden = [...values]
}

function readRaw(locale: 'es' | 'en', path: string): any {
  let current: any = draft.copy?.[locale]
  for (const part of path.split('.')) {
    if (!current || typeof current !== 'object') return undefined
    current = current[part]
  }
  return current
}

function writeRaw(locale: 'es' | 'en', path: string, value: unknown) {
  editing.value.add(`${locale}.${path}`)
  const parts = path.split('.')
  let current: any = draft.copy?.[locale]
  if (!current) return
  for (const part of parts.slice(0, -1)) {
    current[part] ??= {}
    current = current[part]
  }
  if (value === undefined) delete current[parts.at(-1)!]
  else current[parts.at(-1)!] = value
}

function read(locale: 'es' | 'en', path: string): string {
  const current = readRaw(locale, path)
  return typeof current === 'string' ? current : ''
}

function pathFor(group: SectionGroup, field: SectionField): string {
  return group.path ? `${group.path}.${field.key}` : field.key
}

function value(path: string) {
  return { es: read('es', path), en: read('en', path) }
}

function setValue(path: string, next: { es?: string; en?: string }) {
  writeRaw(locale.value, path, next[locale.value] ?? '')
}

function list(locale: 'es' | 'en', path: string): string[] {
  const current = readRaw(locale, path)
  return Array.isArray(current) ? current as string[] : []
}

function objects(path: string): Record<string, any>[] {
  const current = readRaw(locale.value, path)
  return Array.isArray(current) ? current as Record<string, any>[] : []
}

function serviceDestination(source: string) {
  if (definition.value?.id !== 'services') return
  const key = source === 'primary' ? 'complementary' : 'primary'
  const field = groups.value.flatMap(group => group.fields).find(field => field.key === key)
  if (!field?.maxItems) return
  return {
    key,
    label: key === 'primary' ? 'principales' : 'complementarios',
    full: objects(key).length >= field.maxItems,
  }
}

function transferService(source: SectionField, index: number) {
  const destination = serviceDestination(source.key)
  const rows = objects(source.key)
  if (!destination || destination.full || rows.length <= (source.minItems ?? 0) || !rows[index]) return
  writeRaw(locale.value, destination.key, [...objects(destination.key), rows[index]])
  writeRaw(locale.value, source.key, rows.filter((_, i) => i !== index))
}

function richNodes(locale: 'es' | 'en', path: string): SectionInlineNode[] {
  const current = readRaw(locale, path)
  return Array.isArray(current) ? current as SectionInlineNode[] : []
}

function setRichNodes(locale: 'es' | 'en', path: string, next: InlineNode[]) {
  writeRaw(locale, path, next.filter(node => node.type !== 'footnoteRef'))
}

function itemError(path: string, locale: 'es' | 'en', index: number): string {
  return props.errorFor(`copy.${locale}.${path}.${index}`)
}
</script>

<template>
  <div v-if="!definition" class="border border-line bg-page p-5">
    <p class="font-display text-[17px] font-semibold text-ink">Sección desconocida</p>
    <p class="mt-1 text-[12px] text-muted">La sección «{{ draft.sectionId }}» no existe en el registro.</p>
  </div>

  <div v-else>
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2 text-[13px] text-muted">
      <AdminTranslationStatus :items="translationState" />
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :aria-pressed="comparing" @click="comparing = !comparing">
        {{ comparing ? 'Ocultar referencia' : `Ver referencia en ${other.toUpperCase()}` }}
      </button>
    </div>
    <div v-if="tabs.length > 1" class="mb-4 flex flex-wrap gap-1 border-b border-line" role="group" aria-label="Destino del contenido">
      <button v-for="tab in tabs"
        :key="tab.id" type="button" class="border-b-2 px-3 py-2 text-[14px] font-semibold"
        :class="surface === tab.id ? 'border-soft text-soft' : 'border-transparent text-muted'"
        :aria-pressed="surface === tab.id" @click="surface = tab.id">{{ tab.label }}</button>
    </div>
    <AdminPublicUrlBar v-if="publicPaths.length" :entries="publicPaths" class="mb-4" />
    <AdminSectionLinks v-if="groups.length > 1" :key="surface" :sections="links" />
    <AdminFormSection
      v-for="(group, i) in groups"
      :id="`copy-group-${i}`" tabindex="-1"
      :key="`${group.title}:${locale}`"
      :title="group.title"
      :hint="group.hint"
      class="admin-copy-group"
    >
      <div v-for="field in group.fields" :key="field.key" :data-copy-path="`copy.${locale}.${pathFor(group,field)}`"
        :class="{ 'admin-field-title': field.key === 'title', 'admin-field-medium': field.key === 'eyebrow' }">
        <p v-if="comparing" class="mb-2 max-h-44 overflow-auto break-words border-l-2 border-soft/50 pl-3 text-[13px] leading-relaxed text-muted">
          {{ other.toUpperCase() }} · <span :lang="other">{{ reference(readRaw(other, pathFor(group,field))) || '—' }}</span>
        </p>
        <div v-if="!visible(field,pathFor(group,field))" class="admin-detail-add admin-detail-add--compact">
          <span class="admin-detail-add__label">{{ field.hideable ? 'Añadir' : 'Personalizar' }}</span>
          <div class="admin-inline-fields">
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="begin(pathFor(group,field))">
              <UiIcon name="plus" :size="12" /> {{ field.label }}
            </button>
          </div>
        </div>
        <AdminMediaField v-else-if="field.type === 'pdf'" kind="file" :scope="field.key === 'cvFile' ? 'cv' : 'articles'" optional
          :label="field.label" :hint="field.hint" :model-value="read(locale, field.key)"
          :error="errorFor(`copy.${locale}.${field.key}`)" @update:model-value="writeRaw(locale, field.key, $event || undefined)" />
        <AdminLocalized
          v-else-if="field.type === 'localized-text' || field.type === 'localized-textarea'"
          :label="field.label"
          :hint="field.hint"
          :model-value="value(pathFor(group, field))"
          :multiline="field.type === 'localized-textarea'"
          :rows="3"
          :required="!field.optional"
          :optional="field.optional"
          :max="field.max"
          :es-error="errorFor(`copy.es.${pathFor(group, field)}`)"
          :en-error="errorFor(`copy.en.${pathFor(group, field)}`)"
          @update:model-value="setValue(pathFor(group, field), $event)"
        />

        <AdminField
          v-else-if="field.type === 'localized-rich-text'"
          :label="field.label"
          :hint="field.hint"
          :required="!field.optional"
          :optional="field.optional"
          group
          :error="errorFor(`copy.${locale}.${pathFor(group, field)}`)"
        >
          <span class="sr-only">Idioma: {{ languageLabel(locale) }}</span>
          <AdminInlineEditor
            :max="field.max"
            :model-value="richNodes(locale, pathFor(group, field))"
            :ariaLabel="`${field.label} · ${languageLabel(locale)}`"
            :invalid="Boolean(errorFor(`copy.${locale}.${pathFor(group, field)}`))"
            :footnote-ids="[]"
            @update:model-value="setRichNodes(locale, pathFor(group, field), $event)"
          />
        </AdminField>

        <AdminField
          v-else-if="field.type === 'localized-rich-blocks'"
          :label="field.label"
          :hint="field.hint"
          required
          group
          :error="errorFor(`copy.${locale}.${pathFor(group, field)}`)"
        >
          <span class="sr-only">Idioma: {{ languageLabel(locale) }}</span>
          <AdminBlocksEditor
            :errors="errors"
            :max="field.maxItems"
            :blocks="objects(pathFor(group, field))"
            :lang="locale"
            :error-for="errorFor"
            :prefix="`copy.${locale}.${pathFor(group, field)}`"
            :allowed="proseBlockTypes"
            @update:blocks="writeRaw(locale, pathFor(group, field), $event)"
          />
        </AdminField>

        <AdminField
          v-else-if="field.type === 'localized-object-list'"
          :hide-label="group.title === field.label"
          :label="field.label"
          :hint="field.hint"
          :required="!field.optional"
          :optional="field.optional"
          group
          :error="errorFor(`copy.${locale}.${pathFor(group, field)}`)"
        >
          <span class="sr-only">Idioma: {{ languageLabel(locale) }}</span>
          <AdminObjectListEditor
            :name="field.key"
            :destination="serviceDestination(field.key)"
            :errors="errors"
            :items="objects(pathFor(group, field))"
            :fields="field.itemFields ?? []"
            :path-prefix="`copy.${locale}.${pathFor(group, field)}`"
            :error-for="errorFor"
            :item-label="field.itemLabel"
            :min-items="field.minItems ?? 0"
            :max-items="field.maxItems ?? Number.MAX_SAFE_INTEGER"
            @update:items="writeRaw(locale, pathFor(group, field), $event)"
            @transfer="transferService(field, $event)"
          />
        </AdminField>

        <AdminListEditor
          v-else-if="field.type === 'localized-list'"
          :label="field.label"
          :control-label="`${field.label} · ${languageLabel(locale)}`"
          :hint="field.hint"
          :required="!field.optional"
          :optional="field.optional"
          :model-value="list(locale, pathFor(group, field))"
          :min-items="field.minItems"
          :max-items="field.maxItems"
          :max-length="field.max"
          :error="errorFor(`copy.${locale}.${pathFor(group, field)}`)"
          :item-error="index => itemError(pathFor(group, field), locale, index)"
          add-label="Añadir etiqueta"
          @update:model-value="writeRaw(locale, pathFor(group, field), $event)"
        />
        <p v-if="(field.key === 'title' || field.key === 'question') && read(locale,pathFor(group,field)).length > 90" class="mt-1 text-[13px] text-muted">Este texto puede ocupar varias líneas. Revisa la vista previa móvil.</p>
        <div v-if="field.hideable && (hidden(pathFor(group,field)) || field.type === 'pdf' || readRaw(locale,pathFor(group,field))?.length)" class="mt-1 flex flex-wrap items-center gap-3 text-[13px] text-muted">
          <span>{{ field.type === 'pdf' ? 'Mostrar descarga en' : 'Mostrar en' }}</span>
          <label v-for="lang in (['es','en'] as const)" :key="lang" class="inline-flex min-h-8 cursor-pointer items-center gap-1.5">
            <input type="checkbox" class="size-4 accent-soft" :checked="!hidden(pathFor(group,field),lang)"
              :aria-label="`Mostrar ${field.type === 'pdf' ? 'descarga' : field.label.toLowerCase()} en ${lang.toUpperCase()}`"
              @change="toggleHidden(pathFor(group,field),lang)" />
            {{ lang.toUpperCase() }}
          </label>
          <span v-if="hidden(pathFor(group,field))" class="font-semibold text-soft">Oculto · {{ locale.toUpperCase() }}</span>
          <button v-if="field.type.startsWith('localized-text') || field.type === 'localized-rich-text'" type="button"
            class="ml-auto min-h-8 underline underline-offset-4" :aria-label="`Quitar ${field.label.toLowerCase()} en ${locale.toUpperCase()}`"
            @click="clearOptional(pathFor(group,field),field)">Quitar</button>
        </div>
      </div>
      <AdminSeoPreview v-if="group.surface === 'seo' && seoPreview" v-bind="seoPreview" :lang="locale" />
    </AdminFormSection>
    <SectionSources v-if="surface === 'home'" :section="definition.id" @navigate="(module, id) => emit('navigate', module, id)" />
  </div>
</template>
