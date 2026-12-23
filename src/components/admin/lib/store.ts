import { computed, inject, provide, reactive, ref, shallowRef, type InjectionKey } from 'vue'
import {
  deletePrivateRecord,
  deleteRecord,
  inspectDelete,
  listRecords,
  reorderRecords,
  saveRecord,
  saveReviewContent,
  type ReviewPatch,
} from '@/lib/admin/repository'
import { ADMIN_FORM_READ_LIMIT } from '@/lib/admin/limits'
import type { AdminCollection, AdminRecord, EditorialCollection } from '@/lib/admin/validation'
import type { OrderableCollection } from '@/lib/admin/order'
import { describeAdminError } from '@/lib/admin/errors'
import { PublisherApiError, fetchPublishStatus, publishNow, type PublishResult, type PublishStatus } from '@/lib/admin/publisherApi'
import type { CollectionName } from '@/data/schemas/registry'
import { asRecord, isRecord } from './shared'
import {
  allCollections,
  emptyCollections,
  emptyStates,
  loadReadMessages,
  saveReadMessages,
  type CollectionState,
  type Toast,
  type ToastTone,
} from './storeState'
import { stackGroupName as resolveStackGroupName, technologyName as resolveTechnologyName, usesOf as computeUsages, type UsageLink } from './storeUsage'

export type { CollectionState, LoadStatus, Toast, ToastTone } from './storeState'
export type { UsageLink } from './storeUsage'

const DRAFT_MESSAGE = 'No se pudo cargar esta colección.'

export type PublishRequestOutcome = {
  at: number
  message: string
  error: boolean
  ok: boolean
  alreadyExists: boolean
}

function createAdminStore() {
  const records = reactive<Record<AdminCollection, AdminRecord[]>>(emptyCollections())
  const states = reactive<Record<AdminCollection, CollectionState>>(emptyStates())
  const overviewLoading = ref(false)
  const lastSyncedAt = ref<number | null>(null)
  const toasts = shallowRef<Toast[]>([])
  const readMessageIds = ref<string[]>(loadReadMessages())
  const draftsClearedAt = ref(0)
  const publishStatus = shallowRef<PublishStatus | null>(null)
  const publishStatusLoading = ref(false)
  const publishStatusError = ref(false)
  const publishStatusCheckedAt = ref<number | null>(null)
  const publishCooldownUntil = ref<number | null>(null)
  const publishRequestBusy = ref(false)
  const publishResult = shallowRef<PublishRequestOutcome | null>(null)
  let publishStatusRequestId = 0
  let loadPromise: Promise<void> | null = null
  let toastSequence = 0

  const technologiesById = computed(() => new Map(records.technologies.map((row) => [row.id, row])))
  const stackGroupsById = computed(() => new Map(records.stackGroups.map((row) => [row.id, row])))
  const siteAuthor = computed<Record<string, unknown> | null>(() => {
    const settings = records.siteSettings[0]
    const author = settings ? asRecord(settings.data).author : null
    return isRecord(author) ? author : null
  })
  const projectsById = computed(() => new Map(records.projects.map((row) => [row.id, row])))
  const experiencesById = computed(() => new Map(records.experience.map((row) => [row.id, row])))

  const reviewsPending = computed(() =>
    records.reviews.filter((row) => asRecord(row.data).approved !== true).length)
  const messagesUnread = computed(() => {
    const read = new Set(readMessageIds.value)
    return records.forms.filter((row) => !read.has(row.id)).length
  })
  const articlesDraft = computed(() =>
    records.articles.filter((row) => asRecord(row.data).status === 'draft').length)
  const messagesTruncated = computed(() => records.forms.length >= ADMIN_FORM_READ_LIMIT)
  const counts = computed(() => ({
    reviewsPending: reviewsPending.value,
    messagesUnread: messagesUnread.value,
    articlesDraft: articlesDraft.value,
  }))

  async function loadCollection(name: AdminCollection, force = false): Promise<AdminRecord[]> {
    if (!force && states[name].status === 'ready') return records[name]
    states[name].status = 'loading'
    states[name].error = ''
    try {
      const rows = await listRecords(name)
      records[name] = rows
      states[name].status = 'ready'
      states[name].loadedAt = Date.now()
      return rows
    } catch (cause) {
      states[name].status = 'error'
      states[name].error = cause instanceof Error ? cause.message : DRAFT_MESSAGE
      throw cause
    }
  }

  async function loadAll(force = false): Promise<void> {
    if (loadPromise) return loadPromise
    loadPromise = (async () => {
      overviewLoading.value = true
      try {
        await Promise.allSettled(allCollections.map((name) => loadCollection(name, force)))
        lastSyncedAt.value = Date.now()
      } finally {
        overviewLoading.value = false
        loadPromise = null
      }
    })()
    return loadPromise
  }

  function upsert(name: AdminCollection, record: AdminRecord) {
    records[name] = [...records[name].filter((row) => row.id !== record.id), record]
  }

  async function loadPublishStatus(force = false, preserveResult = false): Promise<void> {
    if (publishStatusLoading.value && !force) return
    const requestId = ++publishStatusRequestId
    publishStatusLoading.value = true
    publishStatusError.value = false
    try {
      const status = await fetchPublishStatus()
      if (requestId !== publishStatusRequestId) return
      publishStatus.value = status
      publishStatusCheckedAt.value = Date.now()
      publishCooldownUntil.value = status.manualRetryAfterSeconds > 0
        ? Date.now() + status.manualRetryAfterSeconds * 1000
        : null
      if (!preserveResult && status.pendingChanges === false && status.deployed.status === 'current'
        && publishResult.value && !publishResult.value.error) {
        publishResult.value = null
      }
    } catch {
      if (requestId !== publishStatusRequestId) return
      publishStatusError.value = true
    } finally {
      if (requestId === publishStatusRequestId) publishStatusLoading.value = false
    }
  }

  async function requestPublish(): Promise<PublishResult | null> {
    if (publishRequestBusy.value) return null
    publishRequestBusy.value = true
    publishResult.value = null
    try {
      const result = await publishNow()
      const message = result.alreadyExists
        ? 'Ya hay una publicación en curso. Puede tardar unos minutos.'
        : 'Publicación solicitada. El sitio público se actualizará al terminar.'
      publishResult.value = {
        at: Date.now(),
        message,
        error: false,
        ok: true,
        alreadyExists: result.alreadyExists,
      }
      return result
    } catch (cause) {
      const rateLimited = cause instanceof PublisherApiError && cause.status === 429
      publishResult.value = {
        at: Date.now(),
        message: rateLimited
          ? 'Ya hay una publicación en curso. Puede tardar unos minutos en verse en el sitio público.'
          : describeAdminError(cause, 'No se pudo solicitar la publicación.'),
        error: !rateLimited,
        ok: false,
        alreadyExists: rateLimited,
      }
      return null
    } finally {
      await loadPublishStatus(true, true)
      publishRequestBusy.value = false
    }
  }

  /** Local optimistic hint after a save; the next live check confirms it. */
  function markPublishPending() {
    publishResult.value = null
    if (!publishStatus.value || publishStatus.value.pendingChanges === true) return
    publishStatus.value = { ...publishStatus.value, pendingChanges: true }
  }

  function reset() {
    Object.assign(records, emptyCollections())
    Object.assign(states, emptyStates())
    lastSyncedAt.value = null
    overviewLoading.value = false
    publishStatus.value = null
    publishStatusLoading.value = false
    publishStatusError.value = false
    publishStatusCheckedAt.value = null
    publishCooldownUntil.value = null
    publishRequestBusy.value = false
    publishResult.value = null
    publishStatusRequestId++
    loadPromise = null
  }

  function removeLocal(name: AdminCollection, id: string) {
    records[name] = records[name].filter((row) => row.id !== id)
  }

  async function save(collection: EditorialCollection, data: Record<string, unknown>, creating: boolean, expected?: Record<string, unknown>): Promise<AdminRecord> {
    const saved = await saveRecord(collection, data, creating, expected)
    upsert(collection, saved)
    markPublishPending()
    return saved
  }

  async function remove(collection: CollectionName, id: string, expected: Record<string, unknown>): Promise<void> {
    await deleteRecord(collection, id, expected)
    removeLocal(collection, id)
    markPublishPending()
  }

  async function removePrivate(collection: 'forms' | 'reviews', id: string, expected: Record<string, unknown>): Promise<void> {
    await deletePrivateRecord(collection, id, expected)
    removeLocal(collection, id)
    if (collection === 'reviews') markPublishPending()
  }

  async function saveReview(id: string, patch: ReviewPatch, expected: Record<string, unknown>): Promise<AdminRecord> {
    const saved = await saveReviewContent(id, patch, expected)
    upsert('reviews', saved)
    markPublishPending()
    return saved
  }

  async function reorderCollection(
    collection: OrderableCollection,
    ids: readonly string[],
    expected: Readonly<Record<string, number | null>>,
  ): Promise<void> {
    await reorderRecords(collection, ids, expected)
    records[collection] = records[collection].map((row) => {
      const index = ids.indexOf(row.id)
      return index >= 0 ? { ...row, data: { ...row.data, order: index } } : row
    })
    markPublishPending()
  }

  async function deletionIssues(collection: CollectionName, id: string): Promise<string[]> {
    return inspectDelete(collection, id)
  }

  function notify(message: string, tone: ToastTone = 'success', timeout = tone === 'error' ? 8000 : 4500) {
    const id = ++toastSequence
    toasts.value = [...toasts.value, { id, message, tone }]
    window.setTimeout(() => dismissToast(id), timeout)
  }

  function dismissToast(id: number) {
    toasts.value = toasts.value.filter((toast) => toast.id !== id)
  }

  function persistReadMessageIds() {
    readMessageIds.value = saveReadMessages(readMessageIds.value)
  }

  function markMessageRead(id: string) {
    if (!id || readMessageIds.value.includes(id)) return
    readMessageIds.value = [...readMessageIds.value, id]
    persistReadMessageIds()
  }

  function markAllMessagesRead() {
    const ids = records.forms.map((row) => row.id).filter(Boolean)
    readMessageIds.value = [...readMessageIds.value, ...ids]
    persistReadMessageIds()
  }

  function markMessageUnread(id: string) {
    readMessageIds.value = readMessageIds.value.filter((item) => item !== id)
    persistReadMessageIds()
  }

  function markDraftsCleared() {
    draftsClearedAt.value += 1
  }

  function isMessageRead(id: string): boolean {
    return readMessageIds.value.includes(id)
  }

  function usesOf(collection: CollectionName, id: string): UsageLink[] {
    return computeUsages(records, collection, id)
  }

  function technologyName(id: string): string {
    return resolveTechnologyName(records, id)
  }

  function stackGroupName(id: string): string {
    return resolveStackGroupName(records, id)
  }

  return {
    records,
    states,
    overviewLoading,
    lastSyncedAt,
    toasts,
    counts,
    publishStatus,
    publishStatusLoading,
    publishStatusError,
    publishStatusCheckedAt,
    publishCooldownUntil,
    publishRequestBusy,
    publishResult,
    loadPublishStatus,
    requestPublish,
    markPublishPending,
    technologiesById,
    stackGroupsById,
    siteAuthor,
    projectsById,
    experiencesById,
    reviewsPending,
    messagesUnread,
    messagesTruncated,
    articlesDraft,
    loadAll,
    loadCollection,
    upsert,
    reset,
    removeLocal,
    save,
    remove,
    removePrivate,
    saveReview,
    reorderCollection,
    deletionIssues,
    notify,
    dismissToast,
    markMessageRead,
    markMessageUnread,
    markAllMessagesRead,
    isMessageRead,
    readMessageIds,
    draftsClearedAt,
    markDraftsCleared,
    usesOf,
    technologyName,
    stackGroupName,
  }
}

export type AdminStore = ReturnType<typeof createAdminStore>

const storeKey: InjectionKey<AdminStore> = Symbol('adminStore')

export function provideAdminStore(): AdminStore {
  const store = createAdminStore()
  provide(storeKey, store)
  return store
}

export function useAdminStore(): AdminStore {
  const store = inject(storeKey, null)
  if (!store) throw new Error('useAdminStore requires the admin shell')
  return store
}
