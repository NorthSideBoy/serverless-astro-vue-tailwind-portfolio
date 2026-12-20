import { computed, inject, provide, reactive, ref, shallowRef, type InjectionKey } from 'vue'
import {
  ADMIN_FORM_READ_LIMIT,
  deletePrivateRecord,
  deleteRecord,
  inspectDelete,
  listRecords,
  reorderRecords,
  saveRecord,
  saveReviewContent,
  type ReviewPatch,
} from '@/lib/admin/repository'
import type { AdminCollection, AdminRecord, EditorialCollection } from '@/lib/admin/validation'
import type { OrderableCollection } from '@/lib/admin/order'
import { fetchPublishStatus, type PublishStatus } from '@/lib/admin/publisherApi'
import type { CollectionName } from '@/data/schemas/registry'
import { asRecord, asString, isRecord, localized } from './shared'
import { recordHeading } from './factories'

export type LoadStatus = 'idle' | 'loading' | 'ready' | 'error'

export type CollectionState = {
  status: LoadStatus
  error: string
  loadedAt: number | null
}

export type ToastTone = 'success' | 'error' | 'info'

export type Toast = {
  id: number
  message: string
  tone: ToastTone
}

export type UsageLink = {
  module: CollectionName
  id: string
  label: string
  detail: string
}

const allCollections: AdminCollection[] = [
  'siteSettings',
  'siteSections',
  'stackGroups',
  'technologies',
  'experience',
  'projects',
  'education',
  'certifications',
  'articles',
  'reviews',
  'forms',
]

const READ_STORAGE_KEY = 'sl-admin-read-messages'
const MAX_READ_MESSAGE_IDS = 1000
const DRAFT_MESSAGE = 'No se pudo cargar esta colección.'

function normalizeReadMessageIds(value: readonly unknown[]): string[] {
  const unique = new Set(value.filter((item): item is string => typeof item === 'string' && item.length > 0))
  return [...unique].slice(-MAX_READ_MESSAGE_IDS)
}

function emptyCollections(): Record<AdminCollection, AdminRecord[]> {
  return Object.fromEntries(allCollections.map((name) => [name, []])) as unknown as Record<AdminCollection, AdminRecord[]>
}

function emptyStates(): Record<AdminCollection, CollectionState> {
  return Object.fromEntries(
    allCollections.map((name) => [name, { status: 'idle', error: '', loadedAt: null }]),
  ) as Record<AdminCollection, CollectionState>
}

function loadReadMessages(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(READ_STORAGE_KEY) ?? '[]') as unknown
    return Array.isArray(parsed) ? normalizeReadMessageIds(parsed) : []
  } catch {
    return []
  }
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

  async function loadPublishStatus(force = false): Promise<void> {
    if (publishStatusLoading.value && !force) return
    publishStatusLoading.value = true
    publishStatusError.value = false
    try {
      publishStatus.value = await fetchPublishStatus()
    } catch {
      publishStatusError.value = true
    } finally {
      publishStatusLoading.value = false
    }
  }

  /** Local optimistic hint after a save; the next live check confirms it. */
  function markPublishPending() {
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
    readMessageIds.value = normalizeReadMessageIds(readMessageIds.value)
    try {
      localStorage.setItem(READ_STORAGE_KEY, JSON.stringify(readMessageIds.value))
    } catch {
      // Read state is a convenience; storage can be unavailable.
    }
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

  /**
   * Reverse relations used by the deletion dialog and the “usado en” panel.
   * It reads from the cached graph; the repository still performs the
   * authoritative validation before deleting.
   */
  function usesOf(collection: CollectionName, id: string): UsageLink[] {
    const usages: UsageLink[] = []
    const push = (module: CollectionName, row: AdminRecord, detail: string) => {
      usages.push({ module, id: row.id, label: recordHeading(module, asRecord(row.data)), detail })
    }

    if (collection === 'experience') {
      for (const row of records.projects) {
        const data = asRecord(row.data)
        if (Array.isArray(data.experienceIds) && data.experienceIds.includes(id)) push('projects', row, 'Proyecto')
      }
      for (const row of records.reviews) {
        const data = asRecord(row.data)
        if (Array.isArray(data.experienceIds) && data.experienceIds.includes(id)) push('reviews', row, 'Reseña')
      }
    }
    if (collection === 'projects') {
      for (const row of records.reviews) {
        const data = asRecord(row.data)
        if (Array.isArray(data.projectIds) && data.projectIds.includes(id)) push('reviews', row, 'Reseña')
      }
    }
    if (collection === 'technologies') {
      for (const row of records.projects) {
        const data = asRecord(row.data)
        if (Array.isArray(data.tech) && data.tech.some((item) => asString(asRecord(item).id) === id)) push('projects', row, 'Proyecto')
      }
      for (const row of records.experience) {
        const data = asRecord(row.data)
        if (Array.isArray(data.tech) && data.tech.some((item) => asString(asRecord(item).id) === id)) push('experience', row, 'Experiencia')
      }
    }
    if (collection === 'stackGroups') {
      for (const row of records.technologies) {
        const data = asRecord(row.data)
        if (data.stackGroupId === id) push('technologies', row, 'Tecnología')
      }
    }
    if (collection === 'education' || collection === 'certifications' || collection === 'siteSections') {
      return []
    }
    return usages
  }

  function technologyName(id: string): string {
    const row = technologiesById.value.get(id)
    return row ? asString(asRecord(row.data).name) || id : id
  }

  function stackGroupName(id: string): string {
    const row = stackGroupsById.value.get(id)
    if (!row) return id
    const name = localized(asRecord(row.data).name)
    return name.es || name.en || id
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
    loadPublishStatus,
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
