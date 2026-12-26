<script setup lang="ts">
import { useAdminDraft } from '@/components/admin/lib/draftModel'
import { computed, nextTick, shallowRef, useTemplateRef } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { adminModuleHref, adminRecordHref, type ModuleKey } from '@/components/admin/lib/collections'
import { useAdminStore } from '@/components/admin/lib/store'
import { useAdminLocale } from '@/components/admin/lib/locale'
import { DEFAULT_TECHNOLOGY_HOVER } from '@/components/admin/lib/taxonomy'
import TechnologyPortrait from '../TechnologyPortrait.vue'
import AdminField from '../fields/AdminField.vue'
import AdminFormSection from './AdminFormSection.vue'
import AdminText from '../fields/AdminText.vue'
import AdminSelect from '../fields/AdminSelect.vue'
import AdminToggle from '../fields/AdminToggle.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminRelationPicker from '../fields/AdminRelationPicker.vue'
import AdminMediaField from '../fields/AdminMediaField.vue'
import { imagePreviewLabel } from '@/components/admin/lib/imageLabels'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()
const draft = useAdminDraft()
const emit = defineEmits<{ navigate: [module: ModuleKey, id: string | null, creating: boolean] }>()
const store = useAdminStore()
const { locale } = useAdminLocale()

const typeOptions = [
  { value: 'technology', label: 'Tecnología' },
  { value: 'concept', label: 'Concepto' },
]
const inStack = computed(() => Boolean(draft.stackGroupId))
const selectedGroup = computed(() => {
  const id = String(draft.stackGroupId ?? '')
  return id && store.stackGroupsById.value.has(id) ? store.stackGroupName(id) : ''
})
const pendingChange = shallowRef<{ kind: 'type' | 'group'; value: string | null } | null>(null)
const visibilityControls = useTemplateRef<HTMLElement>('visibilityControls')

const hover = computed(() => draft.hoverColor ?? { ...DEFAULT_TECHNOLOGY_HOVER })
const usages = computed(() => props.creating ? [] : store.usesOf('technologies', String(draft.id ?? '')))
const usageReady = computed(() =>
  store.states.projects.status === 'ready'
  && store.states.experience.status === 'ready'
  && store.states.siteSections.status === 'ready')

function setHover(theme: 'dark' | 'light', value: string) {
  draft.hoverColor = { ...hover.value, [theme]: value }
}

function setType(value: string) {
  draft.type = value
  if (value === 'concept') {
    delete draft.stackGroupId
    delete draft.customIcon
    draft.core = false
  }
}

function setStackGroup(value: string | null) {
  if (value) draft.stackGroupId = value
  else delete draft.stackGroupId
  if (value) {
    draft.type = 'technology'
    draft.hoverColor ??= { ...DEFAULT_TECHNOLOGY_HOVER }
  } else {
    delete draft.customIcon
    draft.core = false
  }
}

function requestType(value: string) {
  pendingChange.value = null
  if (value === 'concept' && inStack.value) {
    pendingChange.value = { kind: 'type', value }
    return
  }
  setType(value)
}

function requestStackGroup(value: string | null) {
  pendingChange.value = null
  if (!value && inStack.value && (draft.customIcon || draft.core)) {
    pendingChange.value = { kind: 'group', value: null }
    return
  }
  setStackGroup(value)
}

function confirmChange() {
  if (pendingChange.value?.kind === 'type') setType(String(pendingChange.value.value))
  else if (pendingChange.value?.kind === 'group') setStackGroup(pendingChange.value.value)
  closePending()
}

function closePending() {
  pendingChange.value = null
  void nextTick(() => visibilityControls.value?.querySelector('select')?.focus())
}

function openGroup(event: MouseEvent, id: string | null, creating = false) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('navigate', 'stackGroups', id, creating)
}

function openUsage(event: MouseEvent, module: ModuleKey, id: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('navigate', module, id, false)
}
</script>

<template>
  <div>
    <AdminFormSection title="Identidad">
      <div class="admin-pair">
        <AdminField class="admin-field-title" label="Nombre" required :error="errorFor('name')">
          <AdminText :model-value="draft.name ?? ''" :invalid="Boolean(errorFor('name'))" @update:model-value="draft.name = String($event)" />
        </AdminField>
        <AdminLocalized label="Etiqueta" :model-value="draft.tag ?? { es: '', en: '' }" required :es-error="errorFor('tag.es')" :en-error="errorFor('tag.en')" @update:model-value="draft.tag = $event" />
      </div>
      <div ref="visibilityControls" class="space-y-3">
        <div class="admin-with-type">
          <AdminField class="admin-field-select" label="Tipo" required :error="errorFor('type')">
            <AdminSelect :model-value="draft.type ?? 'concept'" :options="typeOptions" :invalid="Boolean(errorFor('type'))" @update:model-value="requestType" />
          </AdminField>
          <AdminField label="Enlace" :required="draft.type === 'technology'" :optional="draft.type !== 'technology'" :error="errorFor('href')">
            <AdminText :model-value="draft.href ?? ''" mono placeholder="https://…" :invalid="Boolean(errorFor('href'))" @update:model-value="draft.href = String($event) || undefined" />
          </AdminField>
        </div>
        <div v-if="draft.type !== 'concept'" class="admin-pair">
          <AdminRelationPicker
            label="Grupo del stack"
            collection="stackGroups"
            :model-value="draft.stackGroupId ?? null"
            :error="errorFor('stackGroupId')"
            single
            optional
            :hint="inStack ? '' : 'Sin grupo, no aparece en el stack.'"
            @update:model-value="requestStackGroup"
          />
          <TechnologyPortrait v-if="inStack" class="self-center" compact :data="draft" :group-name="selectedGroup" :locale="locale" />
        </div>
        <div v-if="draft.type !== 'concept'" class="flex flex-wrap items-center gap-x-4 gap-y-2">
          <a v-if="selectedGroup" :href="adminRecordHref('stackGroups', draft.stackGroupId)" class="text-[12px] text-soft underline underline-offset-2 hover:text-ink" @click="openGroup($event, draft.stackGroupId)">
            Ver grupo «{{ selectedGroup }}»
          </a>
          <a :href="`${adminModuleHref('stackGroups')}&nuevo=1`" class="text-[12px] text-soft underline underline-offset-2 hover:text-ink" @click="openGroup($event, null, true)">
            Crear grupo del stack
          </a>
        </div>
        <div v-if="pendingChange" class="border border-line-strong bg-sunken p-3" role="status">
          <p class="text-[12px] leading-relaxed text-ink">
            {{ pendingChange.kind === 'type'
              ? 'Se quitarán el grupo, el icono propio y la marca de principal.'
              : 'Se quitarán el icono propio y la marca de principal.' }}
          </p>
          <div class="mt-2 flex flex-wrap gap-2">
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="confirmChange">Confirmar cambio</button>
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="closePending">Conservar datos</button>
          </div>
        </div>
        <p v-if="draft.type === 'concept'" class="text-[12px] text-muted">Los conceptos aparecen en proyectos, experiencias y la sección de Inteligencia artificial.</p>
      </div>
    </AdminFormSection>

    <AdminFormSection title="Apariencia">
        <AdminToggle v-if="inStack" :model-value="Boolean(draft.core)" label="Tecnología principal" @update:model-value="draft.core = $event" />
        <div class="admin-pair">
          <AdminField label="Clave de icono" :required="inStack && !draft.customIcon" :optional="!inStack" :error="errorFor('icon')">
            <AdminText :model-value="draft.icon ?? ''" mono placeholder="typescript" :invalid="Boolean(errorFor('icon'))" @update:model-value="draft.icon = String($event) || undefined" />
          </AdminField>
          <AdminMediaField
            v-if="inStack"
            label="Icono propio"
            kind="svg"
            scope="tech-icons"
            optional
            :model-value="draft.customIcon ?? ''"
            :error="errorFor('customIcon')"
            preview-ratio="1 / 1"
            preview-fit="contain"
            monochrome
            frame-max-width="12rem"
            :preview-badge="imagePreviewLabel({ aspect: '1/1', fit: 'contain', purpose: 'SVG' })"
            @update:model-value="draft.customIcon = String($event) || undefined"
          />
        </div>
        <div class="admin-inline-fields">
          <AdminField group label="Hover · tema oscuro" :required="inStack" :optional="!inStack" :error="errorFor('hoverColor.dark')">
            <div class="flex items-center gap-2">
              <input type="color" :value="hover.dark" class="h-10 w-12 shrink-0 border border-line bg-sunken p-1" aria-label="Color de hover oscuro" @input="setHover('dark', ($event.target as HTMLInputElement).value)" />
              <label class="max-w-32"><span class="sr-only">Hexadecimal oscuro</span><AdminText :model-value="hover.dark" mono :invalid="Boolean(errorFor('hoverColor.dark'))" @update:model-value="setHover('dark', String($event))" /></label>
            </div>
          </AdminField>
          <AdminField group label="Hover · tema claro" :required="inStack" :optional="!inStack" :error="errorFor('hoverColor.light')">
            <div class="flex items-center gap-2">
              <input type="color" :value="hover.light" class="h-10 w-12 shrink-0 border border-line bg-sunken p-1" aria-label="Color de hover claro" @input="setHover('light', ($event.target as HTMLInputElement).value)" />
              <label class="max-w-32"><span class="sr-only">Hexadecimal claro</span><AdminText :model-value="hover.light" mono :invalid="Boolean(errorFor('hoverColor.light'))" @update:model-value="setHover('light', String($event))" /></label>
            </div>
          </AdminField>
        </div>
        <button v-if="!inStack && draft.hoverColor" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="delete draft.hoverColor">Usar colores predeterminados</button>
    </AdminFormSection>

    <AdminFormSection v-if="!creating" title="Dónde se usa">
      <p v-if="!usageReady" class="text-[12px] text-muted">Referencias no disponibles.</p>
      <template v-else>
        <p v-if="!usages.length" class="text-[13px] text-muted">Sin referencias.</p>
        <ul v-else class="divide-y divide-line border-y border-line">
          <li v-for="usage in usages" :key="`${usage.module}:${usage.id}`">
            <a
              :href="adminRecordHref(usage.module, usage.id)"
              class="flex min-h-11 items-center justify-between gap-3 py-2 text-[13px] text-ink hover:text-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soft"
              @click="openUsage($event, usage.module, usage.id)"
            >
              <span class="min-w-0 truncate">{{ usage.label }}</span>
              <span class="flex shrink-0 items-center gap-1.5 text-[12px] text-muted">{{ usage.detail }} <UiIcon name="arrow-right" :size="12" /></span>
            </a>
          </li>
        </ul>
      </template>
    </AdminFormSection>

  </div>
</template>
