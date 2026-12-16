<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { FwbButton } from 'flowbite-vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { AdminRecord } from '@/lib/admin/validation'
import { collectionConfigs, collectionUsesBilingualFields, currentPublicPath, type ModuleKey } from '@/components/admin/lib/collections'
import { activeAdminLocale, countLocaleIssues, firstLocaleWithIssues, provideAdminLocale } from '@/components/admin/lib/locale'
import { blankRecord, nextOrder, normalizeDraft, recordHeading } from '@/components/admin/lib/factories'
import { newDocumentId } from '@/data/schemas/primitives'
import { isRecordPendingPublish } from '@/components/admin/lib/publish'
import { asNumber, asRecord, clonePlain } from '@/components/admin/lib/shared'
import { errorFor as fieldError, fieldErrors, issueSummary, issuesFor } from '@/components/admin/lib/validation'
import { clearDraft, draftDiffers, readDraft, writeDraft, type StoredDraft } from '@/components/admin/lib/draftStorage'
import { focusFirstInvalid } from '@/components/admin/lib/focus'
import { formatRelative } from '@/components/admin/lib/format'
import { useAdminStore } from '@/components/admin/lib/store'
import { newTechnologyInGroup } from '@/components/admin/lib/taxonomy'
import { useMediaPending } from '@/components/admin/lib/mediaPending'
import { describeAdminError } from '@/lib/admin/errors'
import { prepareArticleForSave, restoreArticleSavedDates } from '@/lib/admin/articleDates'
import { checkMediaIssues } from '@/lib/admin/media'
import AdminDialog from './ui/AdminDialog.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import AdminLanguageSwitch from './ui/AdminLanguageSwitch.vue'
import AdminLoading from './ui/AdminLoading.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'

const AdminPreviewPane = defineAsyncComponent(() => import('./AdminPreviewPane.vue'))
const editorComponents = {
  articles: defineAsyncComponent({ loader: () => import('./editors/ArticleEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  projects: defineAsyncComponent({ loader: () => import('./editors/ProjectEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  experience: defineAsyncComponent({ loader: () => import('./editors/ExperienceEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  education: defineAsyncComponent({ loader: () => import('./editors/EducationEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  certifications: defineAsyncComponent({ loader: () => import('./editors/CertificationEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  siteSections: defineAsyncComponent({ loader: () => import('./editors/SiteSectionEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  siteSettings: defineAsyncComponent({ loader: () => import('./editors/SiteSettingsEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  stackGroups: defineAsyncComponent({ loader: () => import('./editors/StackGroupEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  technologies: defineAsyncComponent({ loader: () => import('./editors/TechnologyEditor.vue'), loadingComponent: AdminLoading, delay: 0 }),
  reviews: null,
} as const

const props = defineProps<{
  collection: CollectionName
  record: AdminRecord | null
  creating: boolean
  stackGroupId?: string | null
  previousId?: string | null
  nextId?: string | null
}>()

const emit = defineEmits<{
  saved: [record: AdminRecord]
  removed: []
  cancelled: []
  dirty: [value: boolean]
  back: []
  'open-record': [id: string]
  navigate: [module: ModuleKey, id: string | null, creating: boolean, groupId?: string]
}>()

const store = useAdminStore()
const mediaPending = useMediaPending()
const activeLocale = activeAdminLocale
provideAdminLocale(activeLocale)
const bilingual = computed(() => collectionUsesBilingualFields(props.collection))
const config = computed(() => collectionConfigs[props.collection])
const source = props.record?.data ?? blankRecord(props.collection, store.records[props.collection])
const initial = props.creating && props.collection === 'technologies' && props.stackGroupId
  ? newTechnologyInGroup(source, props.stackGroupId)
  : source
const draft = reactive<Record<string, any>>(normalizeDraft(props.collection, clonePlain(initial)))
const baseline = ref(JSON.stringify(draft))
const showErrors = ref(false)
const saving = ref(false)
const saveError = ref('')
const mediaErrors = ref<Record<string, string>>({})
const previewOpen = ref(false)
const previewButton = ref<HTMLButtonElement | null>(null)
const editorForm = ref<HTMLElement | null>(null)
let formScrollTop: number | null = null
const draftWarning = ref(false)
const restorable = shallowRef<StoredDraft | null>(null)
let discardOnUnmount = false

const editorComponent = computed(() => editorComponents[props.collection])

function plain(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(draft)) as Record<string, unknown>
}

const issueList = computed(() => !showErrors.value ? [] : issuesFor(
  props.collection,
  props.collection === 'articles'
    ? prepareArticleForSave(plain(), props.record?.data ?? null, new Date().toISOString())
    : plain(),
))
const errorMap = computed(() => fieldErrors(issueList.value))
const localeIssueCounts = computed(() => countLocaleIssues([
  ...issueList.value.map((issue) => issue.path.join('.')),
  ...Object.keys(mediaErrors.value),
]))
const draftDirty = ref(false)
let suppressDirty = false
const dirty = computed(() => draftDirty.value || mediaPending.count.value > 0)
const heading = computed(() => recordHeading(props.collection, draft))
const recordId = computed(() => String(draft.id ?? props.record?.id ?? ''))
const creationTitles: Partial<Record<CollectionName, string>> = {
  articles: 'Nuevo artículo', projects: 'Nuevo proyecto', experience: 'Nueva experiencia',
  education: 'Nueva formación', certifications: 'Nueva certificación',
  technologies: 'Nueva tecnología', stackGroups: 'Nuevo grupo',
}
const displayTitle = computed(() => props.creating ? creationTitles[props.collection] : heading.value)
const actions = ref<HTMLDetailsElement | null>(null)

async function togglePreview() {
  const pane = editorForm.value?.closest<HTMLElement>('[aria-label="Editor"]')
  if (previewOpen.value) {
    previewOpen.value = false
    await nextTick()
    if (pane && formScrollTop !== null) pane.scrollTop = formScrollTop
    previewButton.value?.focus({ preventScroll: true })
    return
  }
  const previousTop = pane?.scrollTop ?? 0
  previewOpen.value = true
  await nextTick()
  formScrollTop = editorForm.value?.getClientRects().length ? null : previousTop
  if (pane && formScrollTop !== null) pane.scrollTop = 0
}

function closeActions() {
  if (!actions.value?.open) return
  actions.value.open = false
  actions.value.querySelector('summary')?.focus()
}

function leaveActions(event: FocusEvent) {
  if (actions.value && !actions.value.contains(event.relatedTarget as Node | null)) actions.value.open = false
}
const publicPath = computed(() => {
  if (props.creating || !props.record) return null
  return currentPublicPath(props.collection, { id: props.record.id, data: draft })
})
const draftKey = computed(() => (props.creating ? '' : (props.record?.id ?? '')))

function errorFor(path: string): string {
  return showErrors.value ? fieldError(errorMap.value, path) || mediaErrors.value[path] || '' : ''
}

const status = computed(() => {
  if (props.collection === 'articles') {
    return draft.status === 'published'
      ? { label: 'Publicado', tone: 'live' as const }
      : { label: 'Borrador', tone: 'draft' as const }
  }
  if (props.collection === 'projects') {
    return draft.visibility === 'private'
      ? { label: 'Privado', tone: 'muted' as const }
      : { label: 'Público', tone: 'live' as const }
  }
  return null
})

const savedPending = computed(() => !props.creating && props.record
  ? isRecordPendingPublish(props.record, store.publishStatus.value)
  : false)

const subtitle = computed(() => {
  if (dirty.value) return 'Cambios sin guardar'
  if (props.creating) return 'Sin guardar'
  return savedPending.value ? 'Guardado · sin publicar' : 'Guardado'
})

function replaceDraft(next: Record<string, unknown>, persisted = false) {
  suppressDirty = true
  for (const key of Object.keys(draft)) delete draft[key]
  const restored = props.collection === 'articles'
    ? restoreArticleSavedDates(next, persisted ? next : props.record?.data ?? null)
    : next
  Object.assign(draft, normalizeDraft(props.collection, clonePlain(restored)))
  void nextTick(() => { suppressDirty = false })
}

function revealFirstIssueLocale(paths: readonly string[]) {
  const target = firstLocaleWithIssues(paths)
  if (target) activeLocale.value = target
}

function restoreLocalDraft() {
  if (!restorable.value) return
  replaceDraft(restorable.value.data)
  draftDirty.value = true
  restorable.value = null
  store.notify('Borrador local restaurado.', 'info')
}

function discardLocalDraft() {
  clearDraft(props.collection, draftKey.value)
  restorable.value = null
  draftWarning.value = false
}

async function save(): Promise<boolean> {
  if (saving.value) return false
  showErrors.value = true
  saveError.value = ''
  mediaErrors.value = {}
  if (mediaPending.count.value) {
    saveError.value = 'Termina o cancela la carga del archivo antes de guardar.'
    store.notify(saveError.value, 'error')
    return false
  }
  if (issueList.value.length) {
    previewOpen.value = false
    revealFirstIssueLocale(issueList.value.map((issue) => issue.path.join('.')))
    await nextTick()
    await focusFirstInvalid()
    return false
  }
  saving.value = true
  try {
    const mediaIssues = await checkMediaIssues(plain())
    if (mediaIssues.length) {
      previewOpen.value = false
      mediaErrors.value = Object.fromEntries(mediaIssues.map((issue) => [issue.field, issue.message]))
      revealFirstIssueLocale(Object.keys(mediaErrors.value))
      await nextTick()
      await focusFirstInvalid()
      throw new Error([...new Set(mediaIssues.map((issue) => issue.message))].slice(0, 8).join(' · '))
    }
    const saved = await store.save(props.collection, plain(), props.creating, props.record?.data)
    baseline.value = JSON.stringify(normalizeDraft(props.collection, clonePlain(saved.data)))
    replaceDraft(saved.data, true)
    draftDirty.value = false
    showErrors.value = false
    clearDraft(props.collection, draftKey.value)
    draftWarning.value = false
    store.notify('Guardado.', 'success')
    emit('saved', saved)
    return true
  } catch (cause) {
    previewOpen.value = false
    saveError.value = describeAdminError(cause, 'No se pudo guardar el registro.')
    store.notify(saveError.value, 'error')
    return false
  } finally {
    saving.value = false
  }
}

const deleteOpen = ref(false)
const deleteBusy = ref(false)
const deleteBlockers = ref<string[]>([])

async function openDelete() {
  if (props.creating || !props.record) return
  deleteOpen.value = true
  deleteBusy.value = true
  deleteBlockers.value = []
  try {
    deleteBlockers.value = await store.deletionIssues(props.collection, props.record.id)
  } catch (cause) {
    deleteBlockers.value = [describeAdminError(cause, 'No se pudo comprobar el impacto del borrado.')]
  } finally {
    deleteBusy.value = false
  }
}

async function confirmDelete() {
  if (!props.record || deleteBusy.value || deleteBlockers.value.length) return
  deleteBusy.value = true
  try {
    await store.remove(props.collection, props.record.id, props.record.data)
    discardOnUnmount = true
    clearDraft(props.collection, props.record.id)
    deleteOpen.value = false
    store.notify('Registro eliminado.', 'success')
    emit('removed')
  } catch (cause) {
    deleteBlockers.value = [describeAdminError(cause, 'No se pudo eliminar el registro.')]
  } finally {
    deleteBusy.value = false
  }
}

const jsonOpen = ref(false)
const jsonText = ref('')
const jsonError = ref('')

function openJson() {
  const editable = plain()
  if (props.collection === 'articles') {
    delete editable.publishedAt
    delete editable.contentUpdatedAt
  }
  jsonText.value = JSON.stringify(editable, null, 2)
  jsonError.value = ''
  jsonOpen.value = true
}

function applyJson() {
  try {
    const parsed = JSON.parse(jsonText.value) as unknown
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('El documento debe ser un objeto.')
    replaceDraft(parsed as Record<string, unknown>)
    jsonOpen.value = false
    showErrors.value = false
    store.notify('JSON aplicado. Todavía no se ha guardado.', 'info')
  } catch {
    jsonError.value = 'El JSON no es válido. Corrígelo antes de aplicarlo.'
  }
}

async function copyId() {
  if (!recordId.value) return
  try {
    await navigator.clipboard.writeText(recordId.value)
    store.notify('Identificador copiado.', 'info')
  } catch {
    store.notify('No se pudo copiar el identificador.', 'error')
  }
}

async function copyRecordLink() {
  try {
    await navigator.clipboard.writeText(window.location.href)
    store.notify('Enlace del registro copiado.', 'info')
  } catch {
    store.notify('No se pudo copiar el enlace.', 'error')
  }
}

function cancelCreation() {
  if (dirty.value) {
    emit('back')
    return
  }
  discardOnUnmount = true
  emit('cancelled')
}

function navigateToModule(module: ModuleKey, id: string | null, creating = false, groupId?: string) {
  emit('navigate', module, id, creating, groupId)
}

const duplicateOpen = ref(false)
const duplicateBusy = ref(false)
const duplicateError = ref('')
const canDuplicate = computed(() =>
  !props.creating
  && Boolean(props.record)
  && config.value.canCreate
  && !['articles', 'siteSections', 'siteSettings'].includes(props.collection))

function openDuplicate() {
  duplicateError.value = ''
  duplicateOpen.value = true
}

async function duplicateRecord() {
  if (!canDuplicate.value || !props.record || duplicateBusy.value) return
  duplicateBusy.value = true
  duplicateError.value = ''
  try {
    const next = plain()
    next.id = newDocumentId()
    next.order = nextOrder(store.records[props.collection])
    delete next.createdAt
    delete next.updatedAt
    if (props.collection === 'projects') {
      next.visibility = 'private'
      next.featured = false
    }
    const saved = await store.save(props.collection, next, true)
    duplicateOpen.value = false
    store.notify('Registro duplicado como copia independiente.', 'success')
    emit('saved', saved)
  } catch (cause) {
    duplicateError.value = describeAdminError(cause, 'No se pudo duplicar el registro.')
  } finally {
    duplicateBusy.value = false
  }
}

function warnBeforeUnload(event: BeforeUnloadEvent) {
  if (!dirty.value) return
  event.preventDefault()
  event.returnValue = ''
}

let draftTimer: number | undefined
watch(dirty, (value) => emit('dirty', value), { immediate: true })
watch(draft, () => {
  if (!suppressDirty) draftDirty.value = true
  window.clearTimeout(draftTimer)
  saveError.value = ''
  mediaErrors.value = {}
  if (!dirty.value) {
    clearDraft(props.collection, draftKey.value)
    draftWarning.value = false
    return
  }
  draftTimer = window.setTimeout(() => {
    draftWarning.value = !writeDraft(props.collection, draftKey.value, plain())
  }, 1000)
}, { deep: true })

/**
 * A batch reorder from the list can change this record's position.
 * Only adopt it while the editor is clean so an external reorder never
 * overwrites a number in the user's draft.
 */
watch(
  () => {
    if (props.creating) return null
    const row = store.records[props.collection].find((entry) => entry.id === recordId.value)
    return row ? asNumber(asRecord(row.data).order) : null
  },
  (next) => {
    if (next === null || props.creating || dirty.value) return
    if (draft.order === next) return
    suppressDirty = true
    draft.order = next
    baseline.value = JSON.stringify(draft)
    draftDirty.value = false
    void nextTick(() => { suppressDirty = false })
  },
)

onMounted(() => {
  const stored = readDraft(props.collection, draftKey.value)
  if (draftDiffers(stored, JSON.parse(baseline.value))) restorable.value = stored
  window.addEventListener('beforeunload', warnBeforeUnload)
})

onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', warnBeforeUnload)
  window.clearTimeout(draftTimer)
  if (dirty.value && !discardOnUnmount) writeDraft(props.collection, draftKey.value, plain())
  emit('dirty', false)
})
</script>

<template>
  <div class="admin-document flex min-h-0 flex-1 flex-col">
    <header class="sticky top-0 z-10 border-b border-line bg-page/95 backdrop-blur">
      <div class="admin-document-bar">
        <div class="flex min-w-0 items-center gap-2">
          <button type="button" class="admin-icon-btn admin-desktop-hide shrink-0" aria-label="Volver a la lista" @click="emit('back')"><UiIcon name="arrow-left" :size="16" /></button>
          <div class="min-w-0">
            <h2 data-editor-title tabindex="-1" :title="displayTitle" class="truncate font-display text-[18px] font-semibold leading-tight text-ink">
              {{ displayTitle }}
            </h2>
            <div class="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
              <AdminStatusBadge v-if="status" :label="status.label" :tone="status.tone" />
              <span :class="dirty ? 'text-soft' : 'text-muted'">{{ subtitle }}</span>
            </div>
          </div>
        </div>
        <div class="admin-document-tools">
          <div v-if="!creating" class="hidden items-center gap-0.5 xl:flex">
            <button type="button" class="admin-icon-btn" :disabled="!previousId" aria-label="Registro anterior" title="Registro anterior" @click="previousId && emit('open-record', previousId)">
              <UiIcon name="chevron-left" :size="16" />
            </button>
            <button type="button" class="admin-icon-btn" :disabled="!nextId" aria-label="Siguiente registro" title="Siguiente registro" @click="nextId && emit('open-record', nextId)">
              <UiIcon name="chevron-right" :size="16" />
            </button>
          </div>
          <AdminLanguageSwitch
            v-if="bilingual"
            v-model="activeLocale"
            :label="collection === 'articles' ? 'Idioma de la traducción' : 'Idioma del contenido'"
            :errors="localeIssueCounts"
            compact
          />
          <a v-if="publicPath && !creating" :href="publicPath" target="_blank" rel="noopener noreferrer" class="admin-icon-btn hidden sm:inline-grid" aria-label="Ver publicado" title="Ver publicado">
            <UiIcon name="external-link" :size="15" />
          </a>
          <button ref="previewButton" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :aria-pressed="previewOpen" aria-label="Vista previa" title="Vista previa" @click="togglePreview">
            <UiIcon name="eye" :size="16" /> <span class="admin-preview-label">Vista previa</span>
          </button>
          <FwbButton class="admin-btn admin-btn--primary admin-btn--sm" :disabled="saving" :aria-busy="saving" @click="save">
            <template #prefix><Spinner v-if="saving" size="xs" tone="on-primary" /><UiIcon v-else name="save" :size="13" /></template>
            {{ saving ? 'Guardando…' : 'Guardar' }}
          </FwbButton>
          <details ref="actions" class="relative" @keydown.esc.prevent="closeActions" @focusout="leaveActions">
            <summary class="admin-icon-btn list-none" aria-label="Más acciones"><UiIcon name="ellipsis" :size="17" /></summary>
            <div class="admin-document-menu" @click="closeActions">
              <template v-if="!creating">
                <a v-if="publicPath" :href="publicPath" target="_blank" rel="noopener noreferrer"><UiIcon name="external-link" :size="15" /> Ver publicado</a>
                <button type="button" @click="copyRecordLink"><UiIcon name="link" :size="15" /> Copiar enlace del registro</button>
                <button type="button" :title="recordId" @click="copyId"><UiIcon name="copy" :size="15" /> Copiar identificador</button>
              </template>
              <button v-if="canDuplicate" type="button" @click="openDuplicate"><UiIcon name="copy" :size="15" /> Duplicar registro</button>
              <button type="button" @click="openJson"><UiIcon name="code" :size="15" /> Editor JSON avanzado</button>
              <button v-if="!creating && config.canDelete" type="button" class="text-danger" @click="openDelete"><UiIcon name="trash" :size="15" /> Eliminar registro</button>
            </div>
          </details>
        </div>
      </div>
    </header>

    <div v-if="restorable" class="flex flex-wrap items-center gap-3 border-b border-soft/30 bg-soft/[0.04] px-4 py-2.5 md:px-6" role="status">
      <UiIcon name="clock" :size="14" class="text-soft" />
      <p class="min-w-0 flex-1 text-[12px] text-muted">Borrador local · {{ formatRelative(restorable.savedAt) }}</p>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="restoreLocalDraft">Restaurar</button>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="discardLocalDraft">Descartar</button>
    </div>

    <div v-if="draftWarning" class="flex flex-wrap items-center gap-2 border-b border-danger/25 bg-danger/[0.04] px-4 py-2 text-[12px] text-danger md:px-6" role="status">
      <UiIcon name="circle-exclamation-point" :size="14" /> El borrador es demasiado grande para guardarse en este navegador. Guarda o descarta los cambios antes de cerrar.
    </div>

    <div :class="{ 'admin-document-split': previewOpen }">
      <div ref="editorForm" class="admin-document-form min-w-0">
        <div v-if="issueList.length" class="border-b border-danger/30 bg-danger/[0.04] px-4 py-3 md:px-6" role="alert" tabindex="-1" data-validation-summary>
          <p class="flex items-center gap-2 text-[12px] font-semibold text-danger"><UiIcon name="circle-exclamation-point" :size="14" /> {{ issueList.length }} {{ issueList.length === 1 ? 'problema de validación' : 'problemas de validación' }}</p>
          <p class="mt-1 max-w-[80ch] text-[12px] leading-relaxed text-muted">{{ issueSummary(issueList) }}</p>
        </div>

        <div class="admin-sheet" :data-collection="collection">
          <component
            :is="editorComponent"
            v-if="editorComponent"
            :draft="draft"
            :creating="creating"
            :errors="errorMap"
            :error-for="errorFor"
            @navigate="navigateToModule"
          />
          <div v-else class="border border-line bg-panel/10 p-6 text-[13px] text-muted">Este registro se modera desde la cola de reseñas.</div>

          <div v-if="saveError" class="mt-4 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] leading-relaxed text-danger" role="alert">{{ saveError }}</div>

          <div v-if="creating" class="mt-3 flex justify-end">
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="saving" @click="cancelCreation">Cancelar</button>
          </div>
        </div>
      </div>

      <AdminPreviewPane
        v-if="previewOpen"
        :collection="collection"
        :data="draft"
        :id="recordId"
        :locale="activeLocale"
        class="admin-document-preview"
        @close="togglePreview"
      />
    </div>

    <AdminDialog :open="deleteOpen" :title="`Eliminar ${config.singular.toLowerCase()}`" :description="recordId" @close="deleteOpen = false">
      <div v-if="deleteBusy" class="flex items-center gap-2 text-[13px] text-muted" role="status"><Spinner size="sm" /> Comprobando relaciones…</div>
      <div v-else-if="deleteBlockers.length" class="space-y-2">
        <p class="text-[13px] text-danger">No se puede eliminar todavía. Estas referencias lo bloquean:</p>
        <ul class="list-inside list-disc space-y-1 border border-danger/25 bg-danger/[0.04] p-3 text-[12px] leading-relaxed text-muted">
          <li v-for="blocker in deleteBlockers" :key="blocker">{{ blocker }}</li>
        </ul>
      </div>
      <div v-else class="space-y-2 text-[13px] leading-relaxed text-muted">
        <p>Se eliminará <strong class="text-ink">{{ heading }}</strong>.</p>
        <p>No se puede deshacer.</p>
      </div>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="deleteOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="deleteBusy || deleteBlockers.length > 0" @click="confirmDelete">
          <UiIcon name="trash" :size="13" /> Eliminar definitivamente
        </button>
      </template>
    </AdminDialog>
    <AdminDialog :open="duplicateOpen" title="Duplicar registro" size="sm" :dismissible="!duplicateBusy" @close="duplicateOpen = false">
      <p class="text-[13px] leading-relaxed text-muted">
        Se guardará una copia independiente de <strong class="text-ink">{{ heading }}</strong>.
        <template v-if="collection === 'projects'"> El proyecto duplicado se guarda como privado y no destacado.</template>
      </p>
      <p v-if="duplicateError" class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger" role="alert">{{ duplicateError }}</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="duplicateBusy" @click="duplicateOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="duplicateBusy" @click="duplicateRecord">
          <Spinner v-if="duplicateBusy" size="xs" tone="on-primary" /><UiIcon v-else name="copy" :size="13" /> {{ duplicateBusy ? 'Duplicando…' : 'Duplicar registro' }}
        </button>
      </template>
    </AdminDialog>
    <AdminDialog :open="jsonOpen" title="Editor JSON avanzado" size="lg" @close="jsonOpen = false">
      <label class="sr-only" for="admin-json-editor">Documento JSON del registro</label>
      <textarea id="admin-json-editor" v-model="jsonText" rows="22" class="admin-control w-full font-mono text-[12px] leading-relaxed" spellcheck="false" aria-describedby="admin-json-error" :aria-invalid="jsonError ? 'true' : undefined" />
      <p v-if="jsonError" id="admin-json-error" class="mt-2 text-[12px] text-danger" role="alert">{{ jsonError }}</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="jsonOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="applyJson">Aplicar al borrador</button>
      </template>
    </AdminDialog>

  </div>
</template>
