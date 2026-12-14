<script setup lang="ts">
import { computed } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import type { SectionDefinition, SectionField, SectionGroup } from '@/data/sections/definitions'
import { sectionDefinition } from '@/data/sections/definitions'
import type { SectionInlineNode } from '@/data/schemas/sectionProse'
import { languageLabel, useAdminLocale } from '@/components/admin/lib/locale'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminListEditor from '../fields/AdminListEditor.vue'
import AdminObjectListEditor from '../fields/AdminObjectListEditor.vue'
import AdminInlineEditor from '../fields/AdminInlineEditor.vue'
import AdminBlocksEditor from '../fields/AdminBlocksEditor.vue'

const proseBlockTypes = ['paragraph', 'list', 'quote', 'callout', 'divider'] as const

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

const { locale } = useAdminLocale()
const definition = computed<SectionDefinition | null>(() => sectionDefinition(props.draft.sectionId))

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
    <AdminFormSection
      v-for="group in definition.groups"
      :key="group.title"
      :title="group.title"
      :hint="group.hint"
      class="admin-copy-group"
    >
      <template v-for="field in group.fields" :key="field.key">
        <AdminLocalized
          v-if="field.type === 'localized-text' || field.type === 'localized-textarea'"
          :class="{ 'admin-field-title': field.key === 'title', 'admin-field-medium': field.key === 'eyebrow' }"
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
          :error="errorFor(`copy.${locale}.${pathFor(group, field)}`)"
        >
          <span class="sr-only">Idioma: {{ languageLabel(locale) }}</span>
          <AdminInlineEditor
            :model-value="richNodes(locale, pathFor(group, field))"
            :aria-label="`${field.label} · ${languageLabel(locale)}`"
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
            :blocks="proseBlocks(locale, pathFor(group, field))"
            :lang="locale"
            :error-for="errorFor"
            :prefix="`copy.${locale}.${pathFor(group, field)}`"
            :allowed="proseBlockTypes"
          />
        </AdminField>

        <AdminListEditor
          v-else-if="field.type === 'localized-textarea-list'"
          :label="field.label"
          :control-label="`${field.label} · ${languageLabel(locale)}`"
          :hint="field.hint"
          :model-value="list(locale, pathFor(group, field))"
          :error="errorFor(`copy.${locale}.${pathFor(group, field)}`)"
          :item-error="(index) => itemError(pathFor(group, field), locale, index)"
          :max-length="field.max"
          :min-items="field.minItems ?? 0"
          :max-items="field.maxItems ?? Number.MAX_SAFE_INTEGER"
          multiline
          :rows="3"
          required
          add-label="Añadir párrafo"
          @update:model-value="setList(locale, pathFor(group, field), $event)"
        />

        <AdminField
          v-else-if="field.type === 'localized-object-list'"
          :hide-label="group.title === field.label"
          :label="field.label"
          :hint="field.hint"
          required
          group
          :error="errorFor(`copy.${locale}.${pathFor(group, field)}`)"
        >
          <span class="sr-only">Idioma: {{ languageLabel(locale) }}</span>
          <AdminObjectListEditor
            :items="objects(locale, pathFor(group, field))"
            :fields="field.itemFields ?? []"
            :path-prefix="`copy.${locale}.${pathFor(group, field)}`"
            :error-for="errorFor"
            :item-label="field.itemLabel"
            :min-items="field.minItems ?? 0"
            :max-items="field.maxItems ?? Number.MAX_SAFE_INTEGER"
            :fixed="field.fixed"
            @update:items="setObjects(locale, pathFor(group, field), $event)"
          />
        </AdminField>

        <AdminListEditor
          v-else-if="field.type === 'localized-list'"
          :label="field.label"
          :control-label="`${field.label} · ${languageLabel(locale)}`"
          :hint="field.hint"
          required
          :model-value="list(locale, pathFor(group, field))"
          :min-items="field.minItems"
          :max-items="field.maxItems"
          :max-length="field.max"
          :error="errorFor(`copy.${locale}.${pathFor(group, field)}`)"
          :item-error="index => itemError(pathFor(group, field), locale, index)"
          add-label="Añadir etiqueta"
          @update:model-value="setList(locale, pathFor(group, field), $event)"
        />
      </template>
    </AdminFormSection>
  </div>
</template>
