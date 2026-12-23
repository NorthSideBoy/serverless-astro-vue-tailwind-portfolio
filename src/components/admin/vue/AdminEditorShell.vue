<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, onMounted, provide, reactive, ref, watch } from 'vue'
import { FwbButton } from 'flowbite-vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { AdminRecord } from '@/lib/admin/validation'
import { collectionConfigs, collectionUsesBilingualFields, currentPublicPath, type ModuleKey } from '@/components/admin/lib/collections'
import { activeAdminLocale, countLocaleIssues, firstLocaleWithIssues, provideAdminLocale } from '@/components/admin/lib/locale'
import { blankRecord, normalizeDraft, recordHeading } from '@/components/admin/lib/factories'
import { newDocumentId } from '@/data/schemas/primitives'
import { describePublishStatus, isRecordPendingPublish } from '@/components/admin/lib/publish'
import { isFutureSchedule } from '@/components/admin/lib/articles'
import { clearArticleHistory, readArticleHistory, recordArticleHistory, type ArticleHistoryEntry } from '@/components/admin/lib/articleHistory'
import { asNumber, asRecord, asString, clonePlain, stableStringify } from '@/components/admin/lib/shared'
import { errorFor as fieldError, fieldErrors, issueSummary, issuesFor } from '@/components/admin/lib/validation'
import { focusFirstInvalid } from '@/components/admin/lib/focus'
import { formatDate, formatRelative } from '@/components/admin/lib/format'
import { useAdminStore } from '@/components/admin/lib/store'
import { newTechnologyInGroup } from '@/components/admin/lib/taxonomy'
import { useMediaPending } from '@/components/admin/lib/mediaPending'
import { describeAdminError } from '@/lib/admin/errors'
import { copyWithNotice } from '@/components/admin/lib/clipboard'
import { prepareArticleForSave, restoreArticleSavedDates } from '@/lib/admin/articleDates'
import { checkMediaIssues } from '@/lib/admin/media'
import AdminDeleteDialog from './dialogs/AdminDeleteDialog.vue'
import AdminDuplicateDialog from './dialogs/AdminDuplicateDialog.vue'
import AdminJsonDialog from './dialogs/AdminJsonDialog.vue'
import AdminHistoryDialog from './dialogs/AdminHistoryDialog.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import AdminLanguageSwitch from './ui/AdminLanguageSwitch.vue'
import AdminLoading from './ui/AdminLoading.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import { vAdminMenu } from './adminMenu'
import { sectionSurfaceKey } from '@/components/admin/lib/context'
import { useAdminDraftHistory } from './useAdminDraftHistory'
import { provideAdminDraft } from '@/components/admin/lib/draftModel'
import { useAdminDraftRecovery } from './useAdminDraftRecovery'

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
  preview: [open: boolean]
}>()

const store = useAdminStore()
const mediaPending = useMediaPending()
const activeLocale = activeAdminLocale
provideAdminLocale(activeLocale)
const sectionSurface = ref('home')
provide(sectionSurfaceKey, sectionSurface)
const bilingual = computed(() => collectionUsesBilingualFields(props.collection))
const config = computed(() => collectionConfigs[props.collection])
const source = props.record?.data ?? blankRecord(props.collection, store.records[props.collection])
const initial = props.creating && props.collection === 'technologies' && props.stackGroupId
  ? newTechnologyInGroup(source, props.stackGroupId)
  : source
const draft = provideAdminDraft(reactive<Record<string, any>>(normalizeDraft(props.collection, clonePlain(initial))))
const baseline = ref(stableStringify(draft))
const showErrors = ref(false)
const saving = ref(false)
const saveError = ref('')
const mediaErrors = ref<Record<string, string>>({})
const previewOpen = ref(false)
const previewButton = ref<HTMLButtonElement | null>(null)
const editorForm = ref<HTMLElement | null>(null)
const documentRoot = ref<HTMLElement | null>(null)
const documentBar = ref<HTMLElement | null>(null)
let barObserver: ResizeObserver | undefined
let formScrollTop: number | null = null
const historyEntries = ref<ArticleHistoryEntry[]>([])
const historyOpen = ref(false)
const publishBusy = computed(() => store.publishRequestBusy.value)
const publishMarkerStatus = computed(() => store.publishStatusError.value ? null : store.publishStatus.value)
const clockTick = ref(Date.now())
let clockTimer: number | undefined
let discardOnUnmount = false

const editorComponent = computed(() => editorComponents[props.collection])

function plain(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(draft)) as Record<string, unknown>
}

function replaceDraft(next: Record<string, unknown>, persisted = false) {
  for (const key of Object.keys(draft)) delete draft[key]
  const restored = props.collection === 'articles'
    ? restoreArticleSavedDates(next, persisted ? next : props.record?.data ?? null)
    : next
  Object.assign(draft, normalizeDraft(props.collection, clonePlain(restored)))
}

const draftHistory = useAdminDraftHistory({
  source: draft,
  snapshot: () => stableStringify(plain()),
  restore: (snapshot) => replaceDraft(JSON.parse(snapshot) as Record<string, unknown>),
})
const { history, historyIndex, reset: resetHistory, undo, redo } = draftHistory

const articleSectionRank = (path: readonly PropertyKey[]): number => {
  const key = String(path[0] ?? '')
  if (key === 'translations') return 0
  if (key === 'slug') return 1
  if (key === 'cover') return 2
  if (key === 'status') return 3
  if (key === 'scheduledFor') return 4
  if (key === 'seo') return 5
  if (key === 'featured') return 6
  return 7
}
const issueList = computed(() => {
  if (!showErrors.value) return []
  const issues = issuesFor(
    props.collection,
    props.collection === 'articles'
      ? prepareArticleForSave(plain(), props.record?.data ?? null, new Date().toISOString())
      : plain(),
  )
  if (props.collection !== 'articles') return issues
  return issues
    .map((issue, index) => ({ issue, index }))
    .sort((left, right) => articleSectionRank(left.issue.path) - articleSectionRank(right.issue.path) || left.index - right.index)
    .map((entry) => entry.issue)
})
const errorMap = computed(() => fieldErrors(issueList.value))
const localeIssueCounts = computed(() => countLocaleIssues([
  ...issueList.value.map((issue) => issue.path.join('.')),
  ...Object.keys(mediaErrors.value),
]))
const contentDirty = computed(() => stableStringify(plain()) !== baseline.value)
const dirty = computed(() => contentDirty.value || mediaPending.count.value > 0)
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

function syncBarHeight() {
  const height = documentBar.value?.offsetHeight
  if (height) documentRoot.value?.style.setProperty('--admin-document-bar-h', `${height}px`)
}
const publicPath = computed(() => {
  if (props.creating || !props.record) return null
  return currentPublicPath(props.collection, { id: props.record.id, data: draft }, activeLocale.value, sectionSurface.value)
})
const draftKey = computed(() => (props.creating ? '' : (props.record?.id ?? '')))

const draftRecovery = useAdminDraftRecovery({
  collection: () => props.collection,
  draftKey: () => draftKey.value,
  draft,
  dirty,
  baseline,
  recordData: () => props.record?.data,
  snapshot: plain,
  restoreDraft: (data) => replaceDraft(data),
  shouldPersistOnUnmount: () => !discardOnUnmount,
  notify: (message, tone = 'success') => store.notify(message, tone),
})
const {
  restorable,
  draftWarning,
  localSavedAt,
  serverUpdatedAt,
  restoreBaseMismatch,
  restoreLocalDraft,
  discardLocalDraft,
  clearRecoveredState,
  markSaved,
} = draftRecovery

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
  ? isRecordPendingPublish(props.record, publishMarkerStatus.value)
  : false)
const articleScheduled = computed(() => props.collection === 'articles' && isFutureSchedule(draft.scheduledFor))
const pendingPublication = computed(() => !props.creating
  && Boolean(props.record)
  && !dirty.value
  && savedPending.value)
const pendingPublicationTitle = computed(() => props.collection === 'articles'
  ? `${articleScheduled.value ? 'Programado' : 'Publicado'} · pendiente de publicación.`
  : 'Cambios guardados · pendiente de publicación.')

const publishState = computed(() => {
  void clockTick.value
  return describePublishStatus({
    status: store.publishStatus.value,
    loading: store.publishStatusLoading.value,
    error: store.publishStatusError.value,
    lastSuccessAt: store.publishStatusCheckedAt.value,
    now: clockTick.value,
  })
})

const publishCooldownSeconds = computed(() => {
  void clockTick.value
  const until = store.publishCooldownUntil.value
  if (!until) return 0
  return Math.max(0, Math.ceil((until - clockTick.value) / 1000))
})

const publishActionDisabled = computed(() => publishBusy.value || publishCooldownSeconds.value > 0)
const publishActionLabel = computed(() => publishBusy.value
  ? 'Solicitando…'
  : publishCooldownSeconds.value > 0
    ? `Espera ${publishCooldownSeconds.value} s`
    : 'Publicar ahora')
const publishCooldownTitle = computed(() => publishCooldownSeconds.value > 0
  ? `Podrás volver a publicar en ${publishCooldownSeconds.value} s.`
  : undefined)

const publishConfirmation = computed(() => {
  if (props.creating || !props.record) return null
  if (dirty.value || savedPending.value) return null
  if (props.collection === 'articles' && draft.status === 'draft') return null
  const state = publishState.value
  return state.kind === 'requested' || state.kind === 'outdated' ? state : null
})

const subtitle = computed(() => {
  if (dirty.value) {
    void clockTick.value
    return localSavedAt.value
      ? `Cambios sin guardar · guardado localmente ${formatRelative(localSavedAt.value)}`
      : 'Cambios sin guardar'
  }
  if (props.creating) return 'Sin guardar'
  if (savedPending.value) return 'Guardado · sin publicar'
  if (publishConfirmation.value) {
    return publishConfirmation.value.kind === 'outdated'
      ? 'Guardado · publicación no aplicada'
      : 'Guardado · publicación solicitada'
  }
  return 'Guardado'
})

const saveLabel = computed(() => {
  if (props.collection !== 'articles') return 'Guardar'
  if (draft.status !== 'published') return 'Guardar'
  const alreadyPublished = !props.creating && props.record?.data?.status === 'published'
  return alreadyPublished ? 'Actualizar' : 'Publicar'
})

const saveHint = computed(() => props.collection === 'articles' && draft.status === 'published'
  ? 'Guarda el artículo como publicado. El sitio público se actualizará en la próxima publicación.'
  : undefined)

const previewLabel = computed(() => previewOpen.value ? 'Volver a la edición' : 'Vista previa')

function isEditableTarget(target: EventTarget | null): boolean {
  const element = target as HTMLElement | null
  return Boolean(element && (
    element.isContentEditable
    || ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName)
  ))
}

function onWindowKeydown(event: KeyboardEvent) {
  if (!(event.metaKey || event.ctrlKey)) return
  if (document.querySelector('dialog[open]')) return
  const key = event.key.toLowerCase()
  if (key === 's') {
    event.preventDefault()
    if (!saving.value) void save()
    return
  }
  // Native field undo/redo must keep working while typing in an editor.
  if (isEditableTarget(event.target)) return
  if (key === 'z' && event.shiftKey) {
    event.preventDefault()
    redo()
    return
  }
  if (key === 'z') {
    event.preventDefault()
    undo()
    return
  }
  if (key === 'y') {
    event.preventDefault()
    redo()
  }
}

function revealFirstIssueLocale(paths: readonly string[]) {
  const target = firstLocaleWithIssues(paths)
  if (target) activeLocale.value = target
  if (props.collection === 'siteSections') {
    const path = paths[0] ?? ''
    sectionSurface.value = path.includes('.index.meta') ? 'seo' : path.includes('.index') ? draft.sectionId : 'home'
  }
}

async function jumpToSectionIssue(path: string) {
  revealFirstIssueLocale([path])
  await nextTick()
  const groups = editorForm.value?.querySelectorAll<HTMLElement>('[data-copy-path]') ?? []
  const group = [...groups].find(el => path === el.dataset.copyPath || path.startsWith(`${el.dataset.copyPath}.`))
  const position = path.slice(group?.dataset.copyPath?.length ?? 0).split('.')[1]
  const row = group?.querySelectorAll<HTMLElement>('[data-section-row], [data-block-index]')[Number(position)]
  const control = (row ?? group)?.querySelector<HTMLElement>('input[aria-invalid=true],textarea[aria-invalid=true],[contenteditable][aria-invalid=true],select[aria-invalid=true]')
    ?? (row ?? group)?.querySelector<HTMLElement>('input,textarea,[contenteditable],button:not(:disabled)')
  if (!control) return focusFirstInvalid()
  control.focus()
  control.scrollIntoView({ block: 'center' })
}

function openHistory() {
  historyEntries.value = readArticleHistory(recordId.value)
  historyOpen.value = true
}

function restoreHistoryVersion(entry: ArticleHistoryEntry) {
  historyOpen.value = false
  replaceDraft(JSON.parse(JSON.stringify(entry.data)) as Record<string, unknown>)
  store.notify('Versión restaurada en el editor. Guarda para aplicarla.', 'info')
}

async function publishNowFromEditor() {
  await store.requestPublish()
  const outcome = store.publishResult.value
  if (outcome) store.notify(outcome.message, outcome.error ? 'error' : 'info')
}

async function refreshPublishStatusFromEditor() {
  await store.loadPublishStatus(true)
  if (store.publishStatusError.value) {
    store.notify('No se pudo comprobar el estado de publicación.', 'error')
    return
  }
  store.notify('Estado de publicación actualizado.', 'info')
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
    const previousData = props.creating ? null : props.record?.data
    const saved = await store.save(props.collection, plain(), props.creating, props.record?.data)
    baseline.value = stableStringify(normalizeDraft(props.collection, clonePlain(saved.data)))
    replaceDraft(saved.data, true)
    showErrors.value = false
    markSaved()
    resetHistory()
    if (props.collection === 'articles') {
      if (previousData) recordArticleHistory(saved.id, previousData)
      recordArticleHistory(saved.id, saved.data)
      historyEntries.value = readArticleHistory(saved.id)
    }
    const draftArticle = props.collection === 'articles' && (saved.data as Record<string, unknown>).status === 'draft'
    store.notify(draftArticle ? 'Guardado.' : 'Guardado. Pendiente de publicación.', 'success')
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
    clearRecoveredState()
    if (props.collection === 'articles') clearArticleHistory(props.record.id)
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
  delete editable.order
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
    const next = { ...(parsed as Record<string, unknown>) }
    // Publication order is owned by the shared order dialog (R-DATA-12).
    delete next.order
    replaceDraft(next)
    jsonOpen.value = false
    showErrors.value = false
    store.notify('JSON aplicado. Todavía no se ha guardado.', 'info')
  } catch {
    jsonError.value = 'El JSON no es válido. Corrígelo antes de aplicarlo.'
  }
}

async function copyId() {
  if (!recordId.value) return
  await copyWithNotice(recordId.value, store.notify, {
    success: 'Identificador copiado.',
    error: 'No se pudo copiar el identificador.',
  })
}

async function copyRecordLink() {
  await copyWithNotice(window.location.href, store.notify, {
    success: 'Enlace del registro copiado.',
    error: 'No se pudo copiar el enlace.',
  })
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
  && !['siteSections', 'siteSettings'].includes(props.collection))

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
    delete next.order
    delete next.createdAt
    delete next.updatedAt
    if (props.collection === 'projects') {
      next.visibility = 'private'
      next.featured = false
    }
    if (props.collection === 'articles') {
      next.status = 'draft'
      next.featured = false
      delete next.publishedAt
      delete next.scheduledFor
      delete next.contentUpdatedAt
      const base = asString(next.slug) || 'articulo'
      const used = new Set(store.records.articles.map((row) => asString(asRecord(row.data).slug)))
      let slug = `${base}-copia`
      let suffix = 2
      while (used.has(slug)) slug = `${base}-copia-${suffix++}`
      next.slug = slug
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

watch(dirty, (value) => emit('dirty', value), { immediate: true })
watch(previewOpen, (value) => emit('preview', value), { immediate: true })
watch(draft, () => {
  saveError.value = ''
  mediaErrors.value = {}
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
    draft.order = next
    baseline.value = stableStringify(plain())
  },
)

watch(() => store.draftsClearedAt.value, clearRecoveredState)

onMounted(() => {
  window.addEventListener('keydown', onWindowKeydown)
  clockTimer = window.setInterval(() => { clockTick.value = Date.now() }, 1_000)
  resetHistory()
  syncBarHeight()
  if (typeof ResizeObserver !== 'undefined' && documentBar.value) {
    barObserver = new ResizeObserver(syncBarHeight)
    barObserver.observe(documentBar.value)
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onWindowKeydown)
  window.clearInterval(clockTimer)
  barObserver?.disconnect()
  emit('preview', false)
  emit('dirty', false)
})
</script>

<template>
  <div ref="documentRoot" class="admin-document flex min-h-0 flex-1 flex-col">
    <header ref="documentBar" class="sticky top-0 z-10 border-b border-line bg-page/95 backdrop-blur">
      <div class="admin-document-bar">
        <div class="flex min-w-0 items-center gap-2">
          <button type="button" class="admin-icon-btn shrink-0" aria-label="Volver a la lista" title="Volver a la lista" @click="emit('back')"><UiIcon name="arrow-left" :size="16" /></button>
          <div class="min-w-0 flex-1">
            <h2 data-editor-title tabindex="-1" :title="displayTitle" class="admin-document-title font-display text-[18px] font-semibold leading-tight text-ink">
              {{ displayTitle }}
            </h2>
            <div class="mt-1 flex flex-wrap items-center gap-2 text-[12px]">
              <AdminStatusBadge v-if="status" :label="status.label" :tone="status.tone" />
              <span :class="dirty ? 'text-soft' : 'text-muted'">{{ subtitle }}</span>
            </div>
          </div>
        </div>
        <div class="admin-document-tools">
          <div v-if="!creating" class="admin-document-secondary items-center gap-0.5">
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
          <div class="admin-document-secondary items-center gap-0.5">
            <button type="button" class="admin-icon-btn" :disabled="historyIndex <= 0" aria-label="Deshacer" title="Deshacer (Ctrl+Z)" @click="undo">
              <UiIcon name="undo-2" :size="15" />
            </button>
            <button type="button" class="admin-icon-btn" :disabled="historyIndex >= history.length - 1" aria-label="Rehacer" title="Rehacer (Ctrl+Shift+Z)" @click="redo">
              <UiIcon name="redo-2" :size="15" />
            </button>
          </div>
          <a v-if="publicPath && !creating" :href="publicPath" target="_blank" rel="noopener noreferrer" class="admin-icon-btn admin-document-secondary" aria-label="Ver publicado" title="Ver publicado">
            <UiIcon name="external-link" :size="15" />
          </a>
          <button ref="previewButton" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :aria-pressed="previewOpen" :aria-label="previewLabel" :title="previewLabel" @click="togglePreview">
            <UiIcon :name="previewOpen ? 'pencil' : 'eye'" :size="16" /> <span class="admin-preview-label">{{ previewLabel }}</span>
          </button>
          <FwbButton class="admin-btn admin-btn--primary admin-btn--sm" :disabled="saving" :aria-busy="saving" :title="saveHint" @click="save">
            <template #prefix><Spinner v-if="saving" size="xs" tone="on-primary" /><UiIcon v-else name="save" :size="13" /></template>
            {{ saving ? 'Guardando…' : saveLabel }}
          </FwbButton>
          <details ref="actions" v-admin-menu class="relative" @keydown.esc.prevent="closeActions" @focusout="leaveActions">
            <summary class="admin-icon-btn list-none" aria-label="Más acciones"><UiIcon name="ellipsis" :size="17" /></summary>
            <div class="admin-document-menu" @click="closeActions">
              <button type="button" :disabled="historyIndex <= 0" @click="undo"><UiIcon name="undo-2" :size="15" /> Deshacer</button>
              <button type="button" :disabled="historyIndex >= history.length - 1" @click="redo"><UiIcon name="redo-2" :size="15" /> Rehacer</button>
              <template v-if="!creating">
                <button type="button" :disabled="!previousId" @click="previousId && emit('open-record', previousId)"><UiIcon name="chevron-left" :size="15" /> Registro anterior</button>
                <button type="button" :disabled="!nextId" @click="nextId && emit('open-record', nextId)"><UiIcon name="chevron-right" :size="15" /> Siguiente registro</button>
                <a v-if="publicPath" :href="publicPath" target="_blank" rel="noopener noreferrer"><UiIcon name="external-link" :size="15" /> Ver publicado</a>
                <button type="button" @click="copyRecordLink"><UiIcon name="link" :size="15" /> Copiar enlace del registro</button>
                <button type="button" :title="recordId" @click="copyId"><UiIcon name="copy" :size="15" /> Copiar identificador</button>
                <button v-if="collection === 'articles'" type="button" @click="openHistory"><UiIcon name="rotate-ccw-clock" :size="15" /> Historial de versiones</button>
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
      <div class="min-w-0 flex-1 text-[12px] text-muted">
        <p>
          Borrador local · {{ formatRelative(restorable.savedAt) }}
          <template v-if="restorable.baseUpdatedAt"> · basado en la versión del {{ formatDate(restorable.baseUpdatedAt) }}</template>
        </p>
        <p v-if="restoreBaseMismatch" class="mt-0.5 text-danger" role="alert">
          El registro se actualizó ({{ formatDate(serverUpdatedAt) }}) después de este borrador. Revísalo antes de restaurar.
        </p>
      </div>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="restoreLocalDraft">Restaurar</button>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="discardLocalDraft">Descartar</button>
    </div>

    <div v-if="draftWarning" class="flex flex-wrap items-center gap-2 border-b border-danger/25 bg-danger/[0.04] px-4 py-2 text-[12px] text-danger md:px-6" role="status">
      <UiIcon name="circle-exclamation-point" :size="14" /> El borrador es demasiado grande para guardarse en este navegador. Guarda o descarta los cambios antes de cerrar.
    </div>

    <div v-if="pendingPublication" class="flex flex-wrap items-center gap-3 border-b border-soft/30 bg-soft/[0.04] px-4 py-2.5 md:px-6" role="status" data-publish-pending>
      <UiIcon name="clock" :size="14" class="shrink-0 text-soft" />
      <p class="min-w-0 flex-1 text-[12px] leading-relaxed text-muted">
        <strong class="font-semibold text-ink">{{ pendingPublicationTitle }}</strong>
        Los cambios están guardados y se incluirán en la próxima publicación. Puedes publicar ahora o esperar a la publicación automática (cada 10 minutos).
      </p>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="publishActionDisabled" :title="publishCooldownTitle" @click="publishNowFromEditor">
        <Spinner v-if="publishBusy" size="xs" tone="on-primary" /><UiIcon v-else name="upload" :size="13" />
        {{ publishActionLabel }}
      </button>
    </div>

    <div
      v-else-if="publishConfirmation"
      class="flex flex-wrap items-center gap-3 border-b px-4 py-2.5 md:px-6"
      :class="publishConfirmation.kind === 'outdated' ? 'border-danger/30 bg-danger/[0.04]' : 'border-soft/30 bg-soft/[0.04]'"
      role="status"
      data-publish-requested
    >
      <UiIcon :name="publishConfirmation.icon" :size="14" class="shrink-0" :class="publishConfirmation.kind === 'outdated' ? 'text-danger' : 'text-soft'" />
      <p class="min-w-0 flex-1 text-[12px] leading-relaxed text-muted">
        <strong class="font-semibold text-ink">{{ publishConfirmation.label }}.</strong> {{ publishConfirmation.detail }}
      </p>
      <button
        v-if="publishConfirmation.kind === 'outdated'"
        type="button"
        class="admin-btn admin-btn--primary admin-btn--sm"
        :disabled="publishActionDisabled"
        :title="publishCooldownTitle"
        @click="publishNowFromEditor"
      >
        <Spinner v-if="publishBusy" size="xs" tone="on-primary" /><UiIcon v-else name="upload" :size="13" />
        {{ publishActionLabel }}
      </button>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="store.publishStatusLoading.value" @click="refreshPublishStatusFromEditor">
        {{ store.publishStatusLoading.value ? 'Comprobando…' : 'Comprobar de nuevo' }}
      </button>
    </div>

    <div :class="{ 'admin-document-split': previewOpen }">
      <div ref="editorForm" class="admin-document-form min-w-0">
        <div v-if="issueList.length" class="border-b border-danger/30 bg-danger/[0.04] px-4 py-3 md:px-6" role="alert" tabindex="-1" data-validation-summary>
          <p class="flex items-center gap-2 text-[12px] font-semibold text-danger"><UiIcon name="circle-exclamation-point" :size="14" /> {{ issueList.length }} {{ issueList.length === 1 ? 'problema de validación' : 'problemas de validación' }}</p>
          <ul v-if="collection === 'siteSections'" class="mt-1 text-[13px] text-muted">
            <li v-for="(issue, i) in issueList" :key="i">
              <button type="button" class="py-1 text-left underline underline-offset-4" @click="jumpToSectionIssue(issue.path.join('.'))">{{ issueSummary([issue]) }}</button>
            </li>
          </ul>
          <p v-else class="mt-1 max-w-[80ch] text-[12px] leading-relaxed text-muted">{{ issueSummary(issueList) }}</p>
        </div>

        <div class="admin-sheet" :data-collection="collection">
          <component
            :is="editorComponent"
            v-if="editorComponent"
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

    <AdminDeleteDialog
      :open="deleteOpen"
      :singular="config.singular"
      :record-id="recordId"
      :heading="heading"
      :busy="deleteBusy"
      :blockers="deleteBlockers"
      @close="deleteOpen = false"
      @confirm="confirmDelete"
    />
    <AdminDuplicateDialog
      :open="duplicateOpen"
      :heading="heading"
      :collection="collection"
      :busy="duplicateBusy"
      :error="duplicateError"
      @close="duplicateOpen = false"
      @confirm="duplicateRecord"
    />
    <AdminJsonDialog
      v-model:text="jsonText"
      :open="jsonOpen"
      :error="jsonError"
      @close="jsonOpen = false"
      @apply="applyJson"
    />
    <AdminHistoryDialog
      :open="historyOpen"
      :entries="historyEntries"
      @close="historyOpen = false"
      @restore="restoreHistoryVersion"
    />
  </div>
</template>
