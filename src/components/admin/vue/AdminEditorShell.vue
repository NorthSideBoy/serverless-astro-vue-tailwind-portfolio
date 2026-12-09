<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { AdminRecord } from '@/lib/admin/validation'
import { collectionConfigs, collectionUsesBilingualFields, currentPublicPath } from '@/components/admin/lib/collections'
import { activeAdminLocale, countLocaleIssues, firstLocaleWithIssues, provideAdminLocale } from '@/components/admin/lib/locale'
import { blankRecord, normalizeDraft, recordHeading } from '@/components/admin/lib/factories'
import { collectionHasOrder, orderPositionOf, sortRowsForOrder } from '@/components/admin/lib/order'
import { asNumber, asRecord, clonePlain } from '@/components/admin/lib/shared'
import { errorFor as fieldError, fieldErrors, issueSummary, issuesFor, rootIssues } from '@/components/admin/lib/validation'
import { clearDraft, draftDiffers, readDraft, writeDraft, type StoredDraft } from '@/components/admin/lib/draftStorage'
import { focusFirstInvalid } from '@/components/admin/lib/focus'
import { formatRelative } from '@/components/admin/lib/format'
import { useAdminStore } from '@/components/admin/lib/store'
import { useMediaPending } from '@/components/admin/lib/mediaPending'
import { describeAdminError } from '@/lib/admin/errors'
import { checkMediaIssues } from '@/lib/admin/media'
import AdminDialog from './ui/AdminDialog.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import AdminLanguageSwitch from './ui/AdminLanguageSwitch.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const AdminPreviewPane = defineAsyncComponent(() => import('./AdminPreviewPane.vue'))
const editorComponents = {
  articles: defineAsyncComponent(() => import('./editors/ArticleEditor.vue')),
  projects: defineAsyncComponent(() => import('./editors/ProjectEditor.vue')),
  experience: defineAsyncComponent(() => import('./editors/ExperienceEditor.vue')),
  education: defineAsyncComponent(() => import('./editors/EducationEditor.vue')),
  certifications: defineAsyncComponent(() => import('./editors/CertificationEditor.vue')),
  siteSections: defineAsyncComponent(() => import('./editors/SiteSectionEditor.vue')),
  siteSettings: defineAsyncComponent(() => import('./editors/SiteSettingsEditor.vue')),
  stackGroups: defineAsyncComponent(() => import('./editors/StackGroupEditor.vue')),
  technologies: defineAsyncComponent(() => import('./editors/TechnologyEditor.vue')),
  reviews: null,
} as const

const props = defineProps<{
  collection: CollectionName
  record: AdminRecord | null
  creating: boolean
}>()

const emit = defineEmits<{
  saved: [record: AdminRecord]
  removed: []
  cancelled: []
  dirty: [value: boolean]
  order: []
  back: []
}>()

const store = useAdminStore()
const mediaPending = useMediaPending()
const activeLocale = activeAdminLocale
provideAdminLocale(activeLocale)
const bilingual = computed(() => collectionUsesBilingualFields(props.collection))
const config = computed(() => collectionConfigs[props.collection])
const source = props.record?.data ?? blankRecord(props.collection, store.records[props.collection])
const draft = reactive<Record<string, any>>(normalizeDraft(props.collection, clonePlain(source)))
const baseline = ref(JSON.stringify(draft))
const showErrors = ref(false)
const saving = ref(false)
const success = ref('')
const saveError = ref('')
const mediaErrors = ref<Record<string, string>>({})
const previewOpen = ref(false)
const orderGuardOpen = ref(false)
const draftWarning = ref(false)
const supportsOrder = computed(() =>
  props.collection !== 'reviews'
  && collectionHasOrder(props.collection))
const restorable = shallowRef<StoredDraft | null>(null)
let discardOnUnmount = false

const editorComponent = computed(() => editorComponents[props.collection])

function plain(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(draft)) as Record<string, unknown>
}

const issueList = computed(() => issuesFor(props.collection, plain()))
const errorMap = computed(() => fieldErrors(issueList.value))
const rootIssueList = computed(() => rootIssues(issueList.value))
const localeIssueCounts = computed(() => countLocaleIssues([
  ...issueList.value.map((issue) => issue.path.join('.')),
  ...Object.keys(mediaErrors.value),
]))
const draftDirty = ref(false)
let suppressDirty = false
const dirty = computed(() => draftDirty.value || mediaPending.count.value > 0)
const heading = computed(() => recordHeading(props.collection, draft))
const recordId = computed(() => String(draft.id ?? props.record?.id ?? ''))
const orderRows = computed(() => supportsOrder.value
  ? sortRowsForOrder(props.collection, store.records[props.collection])
  : [])
const orderPosition = computed(() => orderPositionOf(orderRows.value, recordId.value))
const orderTotal = computed(() => orderRows.value.length)
const displayTitle = computed(() => {
  if (!props.creating) return heading.value
  if (!recordId.value && /sin (título|nombre|organización|asunto)$/i.test(heading.value)) {
    return `Nuevo ${config.value.singular.toLowerCase()}`
  }
  return heading.value
})
const publicPath = computed(() => {
  if (props.creating || !props.record) return null
  return currentPublicPath(props.collection, { id: props.record.id, data: draft })
})
const draftKey = computed(() => (props.creating ? '' : (props.record?.id ?? '')))

function errorFor(path: string): string {
  return showErrors.value ? fieldError(errorMap.value, path) || mediaErrors.value[path] || '' : ''
}

const status = computed(() => {
  if (props.creating) return { label: 'Sin guardar', tone: 'pending' as const }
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
  if (props.collection === 'siteSections') return { label: 'Sección fija', tone: 'muted' as const }
  if (props.collection === 'siteSettings') return { label: 'Ajustes globales', tone: 'info' as const }
  return { label: 'Guardado', tone: 'muted' as const }
})

const subtitle = computed(() => {
  if (!dirty.value && !props.creating) return 'Guardado'
  return 'Cambios sin guardar'
})

function replaceDraft(next: Record<string, unknown>) {
  suppressDirty = true
  for (const key of Object.keys(draft)) delete draft[key]
  Object.assign(draft, clonePlain(next))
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
  success.value = ''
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
    store.notify(`Revisa ${issueList.value.length} ${issueList.value.length === 1 ? 'campo pendiente' : 'campos pendientes'} antes de guardar.`, 'error')
    await nextTick()
    focusFirstInvalid()
    return false
  }
  saving.value = true
  try {
    const mediaIssues = await checkMediaIssues(plain())
    if (mediaIssues.length) {
      mediaErrors.value = Object.fromEntries(mediaIssues.map((issue) => [issue.field, issue.message]))
      revealFirstIssueLocale(Object.keys(mediaErrors.value))
      await nextTick()
      focusFirstInvalid()
      throw new Error([...new Set(mediaIssues.map((issue) => issue.message))].slice(0, 8).join(' · '))
    }
    const saved = await store.save(props.collection, plain(), props.creating, props.record?.data)
    baseline.value = JSON.stringify(saved.data)
    replaceDraft(saved.data)
    draftDirty.value = false
    showErrors.value = false
    success.value = 'Guardado. Se publicará en la próxima compilación.'
    clearDraft(props.collection, draftKey.value)
    draftWarning.value = false
    store.notify('Guardado. Se publicará en la próxima compilación.', 'success')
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

function requestOrder() {
  if (saving.value || props.creating || !props.record || !supportsOrder.value) return
  if (dirty.value) {
    orderGuardOpen.value = true
    return
  }
  emit('order')
}

async function saveThenOrder() {
  orderGuardOpen.value = false
  if (await save()) emit('order')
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
  jsonText.value = JSON.stringify(plain(), null, 2)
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
  discardOnUnmount = true
  clearDraft(props.collection, draftKey.value)
  emit('cancelled')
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
 * A batch reorder from another entry point can change this record's position.
 * Only adopt it while the editor is clean: a dirty draft is saved first before
 * the order dialog opens, so it never loses a number the user typed.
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
  <div class="flex min-h-0 flex-1 flex-col">
    <header class="sticky top-0 z-10 border-b border-line bg-page/95 backdrop-blur">
      <div class="flex flex-wrap items-start justify-between gap-3 px-4 py-3 md:px-6">
        <div class="flex min-w-0 items-start gap-2">
          <button type="button" class="admin-icon-btn admin-desktop-hide mt-0.5" aria-label="Volver a la lista" @click="emit('back')"><UiIcon name="arrow-left" :size="16" /></button>
          <div class="min-w-0">
            <p class="flex flex-wrap items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <span>{{ config.label }}</span>
              <span class="text-line-strong">/</span>
              <span>{{ creating ? 'Nuevo' : 'Registro' }}</span>
            </p>
            <h2 data-editor-title tabindex="-1" class="mt-1 truncate font-display text-[18px] font-semibold tracking-[-0.02em] text-ink outline-none md:text-[22px]">
              {{ displayTitle }}
            </h2>
            <div class="mt-1 flex flex-wrap items-center gap-2">
              <code v-if="recordId" class="max-w-full truncate font-mono text-[10px] text-muted">{{ recordId }}</code>
              <button v-if="recordId" type="button" class="admin-icon-btn h-6 w-6" aria-label="Copiar identificador" @click="copyId"><UiIcon name="copy" :size="11" /></button>
              <button v-if="recordId" type="button" class="admin-icon-btn h-6 w-6" aria-label="Copiar enlace del registro" @click="copyRecordLink"><UiIcon name="link" :size="11" /></button>
              <AdminStatusBadge :label="status.label" :tone="status.tone" />
              <span class="font-mono text-[10px] uppercase tracking-[0.08em]" :class="dirty ? 'text-soft' : 'text-muted'">{{ subtitle }}</span>
            </div>
          </div>
        </div>
        <div class="flex shrink-0 items-center gap-1.5">
          <a v-if="publicPath" :href="publicPath" target="_blank" rel="noopener noreferrer" class="admin-btn admin-btn--quiet admin-btn--sm" aria-label="Abrir la última versión publicada" title="Abrir la última versión publicada">
            <UiIcon name="external-link" :size="13" /> <span class="hidden xl:inline">Ver publicado</span>
          </a>
          <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="saving" @click="save">
            <UiIcon name="save" :size="13" /> {{ saving ? 'Guardando…' : 'Guardar' }}
          </button>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :aria-pressed="previewOpen" aria-label="Vista previa" title="Vista previa" @click="previewOpen = !previewOpen">
            <UiIcon name="eye" :size="14" /> <span class="hidden sm:inline">Vista previa</span>
          </button>
          <button
            v-if="supportsOrder && !creating"
            type="button"
            class="admin-btn admin-btn--ghost admin-btn--sm admin-mobile-hide"
            :disabled="saving"
            :aria-label="`Orden de publicación de ${config.label.toLowerCase()}`"
            :title="`Cambiar el orden de publicación de ${config.label.toLowerCase()}`"
            @click="requestOrder"
          >
            <UiIcon name="grip-vertical" :size="14" /> Orden
          </button>
          <details class="relative">
            <summary class="admin-icon-btn list-none" aria-label="Más acciones"><UiIcon name="ellipsis" :size="17" /></summary>
            <div class="absolute right-0 top-10 z-20 w-56 border border-line-strong bg-section py-1 shadow-[0_14px_40px_rgb(0_0_0/0.3)]">
              <button type="button" class="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-muted transition hover:bg-panel hover:text-ink" @click="openJson"><UiIcon name="code" :size="13" /> Editor JSON avanzado</button>
              <button v-if="!creating && config.canDelete" type="button" class="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-danger transition hover:bg-danger/[0.06]" @click="openDelete"><UiIcon name="trash" :size="13" /> Eliminar registro</button>
              <button v-if="creating" type="button" class="flex w-full items-center gap-2 px-3 py-2 text-left text-[12px] text-muted transition hover:bg-panel hover:text-ink" @click="cancelCreation"><UiIcon name="x" :size="13" /> Cancelar creación</button>
            </div>
          </details>
        </div>
      </div>
    </header>

    <div v-if="bilingual" class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-panel/10 px-4 py-2.5 md:px-6">
      <UiIcon name="languages" :size="14" class="shrink-0 text-soft" />
      <div class="min-w-0 flex-1">
        <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ collection === 'articles' ? 'Idioma de la traducción' : 'Idioma del contenido' }}</p>
        <p class="mt-0.5 text-[12px] leading-relaxed text-muted">Los campos bilingües se editan en un idioma a la vez; ambos se guardan.</p>
      </div>
      <AdminLanguageSwitch
        v-model="activeLocale"
        :label="collection === 'articles' ? 'Idioma de la traducción' : 'Idioma del contenido'"
        :errors="localeIssueCounts"
      />
    </div>

    <div v-if="supportsOrder" class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-panel/10 px-4 py-2.5 md:px-6">
      <UiIcon name="grip-vertical" :size="14" class="shrink-0 text-soft" />
      <div class="min-w-0 flex-1">
        <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Orden de publicación</p>
        <p class="mt-0.5 text-[12px] leading-relaxed text-muted">
          <template v-if="creating">Se asigna automáticamente al guardar.</template>
          <template v-else-if="orderPosition">Posición {{ orderPosition }} de {{ orderTotal }} en la lista de orden.</template>
          <template v-else>Este registro no aparece en la lista de orden.</template>
        </p>
      </div>
      <button v-if="!creating" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="saving" @click="requestOrder">
        <UiIcon name="grip-vertical" :size="13" /> Cambiar orden
      </button>
    </div>

    <div v-if="restorable" class="flex flex-wrap items-center gap-3 border-b border-soft/30 bg-soft/[0.04] px-4 py-2.5 md:px-6" role="status">
      <UiIcon name="clock" :size="14" class="text-soft" />
      <p class="min-w-0 flex-1 text-[12px] text-muted">Hay un borrador local de {{ formatRelative(restorable.savedAt) }} para este registro.</p>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="restoreLocalDraft">Restaurar</button>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="discardLocalDraft">Descartar</button>
    </div>

    <div v-if="draftWarning" class="flex flex-wrap items-center gap-2 border-b border-danger/25 bg-danger/[0.04] px-4 py-2 text-[12px] text-danger md:px-6" role="status">
      <UiIcon name="circle-exclamation-point" :size="14" /> El borrador es demasiado grande para guardarse en este navegador. Guarda o descarta los cambios antes de cerrar.
    </div>

    <div class="grid min-h-0 flex-1" :class="previewOpen ? '2xl:grid-cols-[minmax(0,1fr)_minmax(26rem,0.72fr)]' : ''">
      <div class="min-w-0" :class="previewOpen ? 'hidden 2xl:block' : 'block'">
        <div v-if="rootIssueList.length || (issueList.length && showErrors)" class="border-b border-danger/30 bg-danger/[0.04] px-4 py-3 md:px-6 outline-none" role="alert" tabindex="-1" data-validation-summary>
          <p class="flex items-center gap-2 text-[12px] font-semibold text-danger"><UiIcon name="circle-exclamation-point" :size="14" /> {{ issueList.length }} {{ issueList.length === 1 ? 'problema de validación' : 'problemas de validación' }}</p>
          <p class="mt-1 max-w-[80ch] text-[12px] leading-relaxed text-muted">{{ issueSummary(issueList) }}</p>
        </div>

        <div class="mx-auto max-w-[64rem] px-4 py-4 md:px-6 md:py-5">
          <component
            :is="editorComponent"
            v-if="editorComponent"
            :draft="draft"
            :creating="creating"
            :errors="errorMap"
            :error-for="errorFor"
          />
          <div v-else class="border border-line bg-panel/10 p-6 text-[13px] text-muted">Este registro se modera desde la cola de reseñas.</div>

          <div v-if="success && !dirty" class="mt-4 flex items-center gap-2 border border-status/40 bg-status/[0.04] px-3 py-2 text-[12px] text-[color:var(--admin-status-ink)]" role="status">
            <UiIcon name="circle-check" :size="14" /> {{ success }}
          </div>

          <div v-if="saveError" class="mt-4 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] leading-relaxed text-danger" role="alert">{{ saveError }}</div>

          <div class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <div class="flex items-center gap-2 text-[12px] text-muted">
              <span v-if="dirty" class="h-1.5 w-1.5 rounded-full bg-soft" aria-hidden="true" />
              <span>{{ dirty ? 'Cambios sin guardar' : creating ? 'Sin guardar' : 'Sin cambios' }}</span>
              <span v-if="issueList.length" class="text-danger">· {{ issueList.length }} pendientes</span>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <button v-if="creating" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="saving" @click="cancelCreation">Cancelar</button>
              <button type="button" class="admin-btn admin-btn--primary" :disabled="saving" @click="save">
                <UiIcon name="save" :size="14" /> {{ saving ? 'Guardando…' : 'Guardar cambios' }}
              </button>
            </div>
          </div>
          <p class="mt-1.5 text-right font-mono text-[10px] uppercase tracking-[0.08em] text-muted">Guardar no publica al instante</p>
        </div>
      </div>

      <AdminPreviewPane
        v-if="previewOpen"
        :collection="collection"
        :data="draft"
        :id="recordId"
        class="border-l-0 border-t border-line 2xl:border-l 2xl:border-t-0"
        @close="previewOpen = false"
      />
    </div>

    <AdminDialog :open="deleteOpen" :title="`Eliminar ${config.singular.toLowerCase()}`" :description="recordId" @close="deleteOpen = false">
      <div v-if="deleteBusy" class="flex items-center gap-2 text-[13px] text-muted"><UiIcon name="refresh-cw" :size="14" class="animate-spin motion-reduce:animate-none" /> Comprobando relaciones…</div>
      <div v-else-if="deleteBlockers.length" class="space-y-2">
        <p class="text-[13px] text-danger">No se puede eliminar todavía. Estas referencias lo bloquean:</p>
        <ul class="list-inside list-disc space-y-1 border border-danger/25 bg-danger/[0.04] p-3 text-[12px] leading-relaxed text-muted">
          <li v-for="blocker in deleteBlockers" :key="blocker">{{ blocker }}</li>
        </ul>
      </div>
      <div v-else class="space-y-2 text-[13px] leading-relaxed text-muted">
        <p>Se eliminará <strong class="text-ink">{{ heading }}</strong>.</p>
        <p>No se puede deshacer. El sitio público mantendrá la versión anterior hasta la próxima publicación.</p>
      </div>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="deleteOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="deleteBusy || deleteBlockers.length > 0" @click="confirmDelete">
          <UiIcon name="trash" :size="13" /> Eliminar definitivamente
        </button>
      </template>
    </AdminDialog>

    <AdminDialog :open="jsonOpen" title="Editor JSON avanzado" description="Para diagnosticar o pegar estructuras complejas. El formulario es la vía principal." size="lg" @close="jsonOpen = false">
      <label class="sr-only" for="admin-json-editor">Documento JSON del registro</label>
      <textarea id="admin-json-editor" v-model="jsonText" rows="22" class="admin-control w-full font-mono text-[12px] leading-relaxed" spellcheck="false" aria-describedby="admin-json-error" :aria-invalid="jsonError ? 'true' : undefined" />
      <p v-if="jsonError" id="admin-json-error" class="mt-2 text-[12px] text-danger" role="alert">{{ jsonError }}</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="jsonOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="applyJson">Aplicar al borrador</button>
      </template>
    </AdminDialog>

    <AdminDialog
      :open="orderGuardOpen"
      title="Guarda antes de ordenar"
      description="Hay cambios sin guardar en este registro."
      size="sm"
      @close="orderGuardOpen = false"
    >
      <p class="text-[13px] leading-relaxed text-muted">
        El orden se guarda aparte. Guarda primero este registro para que la posición que ves aquí sea la que se publicará.
      </p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="orderGuardOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="saving" @click="saveThenOrder">
          <UiIcon name="save" :size="13" /> {{ saving ? 'Guardando…' : 'Guardar y ordenar' }}
        </button>
      </template>
    </AdminDialog>
  </div>
</template>
