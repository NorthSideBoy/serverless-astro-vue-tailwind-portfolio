<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import type { SectionDefinition, SectionField, SectionGroup } from '@/data/sections/definitions'
import { sectionDefinition } from '@/data/sections/definitions'
import type { SectionInlineNode } from '@/data/schemas/sectionProse'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminListEditor from '../fields/AdminListEditor.vue'
import AdminObjectListEditor from '../fields/AdminObjectListEditor.vue'
import AdminInlineEditor from '../fields/AdminInlineEditor.vue'
import AdminBlocksEditor from '../fields/AdminBlocksEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const bodyLocale = ref<'es' | 'en'>('es')
const proseBlockTypes = ['paragraph', 'list', 'quote', 'callout', 'divider'] as const

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

const definition = computed<SectionDefinition | null>(() => sectionDefinition(props.draft.id))

function readRaw(locale: 'es' | 'en', path: string): any {
  let current: any = props.draft.copy?.[locale]
  for (const part of path.split('.')) {
    if (!current || typeof current !== 'object') return undefined
    current = current[part]
  }
  return current
}

function writeRaw(locale: 'es' | 'en', path: string, value: unknown) {
  const parts = path.split('.')
  let current: any = props.draft.copy?.[locale]
  if (!current) return
  for (const part of parts.slice(0, -1)) {
    current[part] ??= {}
    current = current[part]
  }
  current[parts.at(-1)!] = value
}

function read(locale: 'es' | 'en', path: string): string {
  const current = readRaw(locale, path)
  return typeof current === 'string' ? current : ''
}

function write(locale: 'es' | 'en', path: string, value: string) {
  writeRaw(locale, path, value)
}

function pathFor(group: SectionGroup, field: SectionField): string {
  return group.path ? `${group.path}.${field.key}` : field.key
}

function value(path: string) {
  return { es: read('es', path), en: read('en', path) }
}

function setValue(path: string, next: { es?: string; en?: string }) {
  write('es', path, next.es ?? '')
  write('en', path, next.en ?? '')
}

function list(locale: 'es' | 'en', path: string): string[] {
  const current = readRaw(locale, path)
  return Array.isArray(current) ? current as string[] : ['']
}

function setList(locale: 'es' | 'en', path: string, next: string[]) {
  writeRaw(locale, path, next)
}

function objects(locale: 'es' | 'en', path: string): Record<string, any>[] {
  const current = readRaw(locale, path)
  return Array.isArray(current) ? current as Record<string, any>[] : []
}

function setObjects(locale: 'es' | 'en', path: string, next: Record<string, any>[]) {
  writeRaw(locale, path, next)
}

function richNodes(locale: 'es' | 'en', path: string): SectionInlineNode[] {
  const current = readRaw(locale, path)
  return Array.isArray(current) ? current as SectionInlineNode[] : []
}

function setRichNodes(locale: 'es' | 'en', path: string, next: SectionInlineNode[]) {
  writeRaw(locale, path, next)
}

function proseBlocks(locale: 'es' | 'en', path: string): Record<string, any>[] {
  const current = readRaw(locale, path)
  return Array.isArray(current) ? current as Record<string, any>[] : []
}

function setListItem(locale: 'es' | 'en', path: string, index: number, value: string) {
  const next = [...list(locale, path)]
  next[index] = value
  setList(locale, path, next)
}

function addListItem(locale: 'es' | 'en', path: string) {
  setList(locale, path, [...list(locale, path), ''])
}

function removeListItem(locale: 'es' | 'en', path: string, index: number) {
  const next = list(locale, path)
  if (next.length <= 1) return
  setList(locale, path, next.filter((_, itemIndex) => itemIndex !== index))
}

const languageLabel = (locale: 'es' | 'en') => locale === 'es' ? 'Español' : 'Inglés'

function itemError(path: string, locale: 'es' | 'en', index: number): string {
  return props.errorFor(`copy.${locale}.${path}.${index}`)
}
</script>

<template>
  <div v-if="!definition" class="border border-line bg-page p-5">
    <p class="font-display text-[17px] font-semibold text-ink">Sección desconocida</p>
    <p class="mt-1 text-[12px] text-muted">El identificador «{{ draft.id }}» no existe en el registro de secciones.</p>
  </div>

  <div v-else class="space-y-3">
    <div class="border border-line bg-sunken/35 px-3 py-2.5">
      <div class="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p class="admin-section-label">Sección fija</p>
          <p class="mt-1 font-display text-[16px] font-semibold text-ink">{{ definition.label }}</p>
        </div>
        <p class="font-mono text-[10px] text-muted">id: {{ definition.id }}</p>
      </div>
      <p class="mt-2 text-[11.5px] leading-relaxed text-muted">{{ definition.hint }}</p>
    </div>

    <AdminFormSection
      v-for="(group, groupIndex) in definition.groups"
      :key="group.title"
      :index="String(groupIndex + 1).padStart(2, '0')"
      :title="group.title"
      :hint="group.hint"
    >
      <template v-for="field in group.fields" :key="field.key">
        <AdminLocalized
          v-if="field.type === 'localized-text' || field.type === 'localized-textarea'"
          :label="field.label"
          :hint="field.hint"
          :model-value="value(pathFor(group, field))"
          :multiline="field.type === 'localized-textarea'"
          :rows="3"
          required
          :max="field.max"
          :es-error="errorFor(`copy.es.${pathFor(group, field)}`)"
          :en-error="errorFor(`copy.en.${pathFor(group, field)}`)"
          @update:model-value="setValue(pathFor(group, field), $event)"
        />

        <AdminField
          v-else-if="field.type === 'localized-rich-text'"
          :label="field.label"
          :hint="field.hint"
          required
          group
          :error="errorFor(`copy.es.${pathFor(group, field)}`) || errorFor(`copy.en.${pathFor(group, field)}`)"
        >
          <div class="grid gap-4 lg:grid-cols-2">
            <div v-for="lang in (['es', 'en'] as const)" :key="lang" class="border border-line bg-page/35 p-3">
              <p class="mb-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">{{ languageLabel(lang) }}</p>
              <AdminInlineEditor
                :model-value="richNodes(lang, pathFor(group, field))"
                :aria-label="`${field.label} · ${languageLabel(lang)}`"
                :invalid="Boolean(errorFor(`copy.${lang}.${pathFor(group, field)}`))"
                :footnote-ids="[]"
                @update:model-value="setRichNodes(lang, pathFor(group, field), $event)"
              />
              <p v-if="errorFor(`copy.${lang}.${pathFor(group, field)}`)" class="mt-1 text-[11px] text-danger">{{ errorFor(`copy.${lang}.${pathFor(group, field)}`) }}</p>
            </div>
          </div>
        </AdminField>

        <AdminField
          v-else-if="field.type === 'localized-rich-blocks'"
          :label="field.label"
          :hint="field.hint"
          required
          group
          :error="errorFor(`copy.es.${pathFor(group, field)}`) || errorFor(`copy.en.${pathFor(group, field)}`)"
        >
          <div class="mb-3 flex items-center border border-line w-fit" role="group" aria-label="Idioma del cuerpo">
            <button
              v-for="lang in (['es', 'en'] as const)"
              :key="lang"
              type="button"
              class="px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] transition"
              :class="bodyLocale === lang ? 'bg-soft/[0.08] text-soft' : 'text-muted hover:text-ink'"
              :aria-pressed="bodyLocale === lang"
              @click="bodyLocale = lang"
            >{{ lang }}</button>
          </div>
          <AdminBlocksEditor
            :blocks="proseBlocks(bodyLocale, pathFor(group, field))"
            :lang="bodyLocale"
            :error-for="errorFor"
            :prefix="`copy.${bodyLocale}.${pathFor(group, field)}`"
            :allowed="proseBlockTypes"
          />
        </AdminField>

        <template v-else-if="field.type === 'localized-textarea-list'">
          <AdminListEditor
            v-for="lang in (['es', 'en'] as const)"
            :key="`${field.key}-${lang}`"
            :label="`${field.label} · ${languageLabel(lang)}`"
            :hint="field.hint"
            :model-value="list(lang, pathFor(group, field))"
            :error="errorFor(`copy.${lang}.${pathFor(group, field)}`)"
            :item-error="(index) => itemError(pathFor(group, field), lang, index)"
            :max-length="field.max"
            :min-items="field.minItems ?? 0"
            :max-items="field.maxItems ?? Number.MAX_SAFE_INTEGER"
            multiline
            :rows="3"
            required
            add-label="Añadir párrafo"
            @update:model-value="setList(lang, pathFor(group, field), $event)"
          />
        </template>

        <AdminField
          v-else-if="field.type === 'localized-object-list'"
          :label="field.label"
          :hint="field.hint"
          required
          group
          :error="errorFor(`copy.es.${pathFor(group, field)}`) || errorFor(`copy.en.${pathFor(group, field)}`)"
        >
          <div class="grid gap-4 lg:grid-cols-2">
            <div v-for="lang in (['es', 'en'] as const)" :key="lang" class="border border-line bg-page/35 p-3">
              <p class="mb-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">{{ languageLabel(lang) }}</p>
              <AdminObjectListEditor
                :items="objects(lang, pathFor(group, field))"
                :fields="field.itemFields ?? []"
                :path-prefix="`copy.${lang}.${pathFor(group, field)}`"
                :error-for="errorFor"
                :item-label="field.itemLabel"
                :min-items="field.minItems ?? 0"
                :max-items="field.maxItems ?? Number.MAX_SAFE_INTEGER"
                :fixed="field.fixed"
                @update:items="setObjects(lang, pathFor(group, field), $event)"
              />
            </div>
          </div>
        </AdminField>

        <AdminField
          v-else-if="field.type === 'localized-list'"
          :label="field.label"
          :hint="field.hint"
          required
          group
          :error="errorFor(`copy.es.${pathFor(group, field)}`) || errorFor(`copy.en.${pathFor(group, field)}`)"
        >
          <div class="grid gap-4 md:grid-cols-2">
            <div v-for="lang in (['es', 'en'] as const)" :key="lang" class="border border-line bg-page/35 p-3">
              <p class="mb-2 font-mono text-[9.5px] uppercase tracking-[0.12em] text-muted">{{ languageLabel(lang) }}</p>
              <div class="space-y-1.5">
                <div v-for="(item, index) in list(lang, pathFor(group, field))" :key="index" class="flex items-center gap-1.5">
                  <input
                    :value="item"
                    class="admin-control min-w-0 flex-1 text-[13px]"
                    :class="itemError(pathFor(group, field), lang, index) ? 'admin-control--invalid' : ''"
                    :aria-label="`${field.label} · ${languageLabel(lang)} · ${index + 1}`"
                    @input="setListItem(lang, pathFor(group, field), index, ($event.target as HTMLInputElement).value)"
                  />
                  <button type="button" class="admin-icon-btn" :disabled="list(lang, pathFor(group, field)).length <= 1" :aria-label="`Eliminar ${field.label.toLowerCase()} ${index + 1}`" @click="removeListItem(lang, pathFor(group, field), index)"><UiIcon name="trash" :size="12" /></button>
                </div>
                <p v-for="(item, index) in list(lang, pathFor(group, field))" v-show="itemError(pathFor(group, field), lang, index)" :key="`error-${index}`" class="text-[11px] text-danger">{{ itemError(pathFor(group, field), lang, index) }}</p>
                <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addListItem(lang, pathFor(group, field))"><UiIcon name="plus" :size="12" /> Añadir</button>
              </div>
            </div>
          </div>
        </AdminField>
      </template>
    </AdminFormSection>
  </div>
</template>
