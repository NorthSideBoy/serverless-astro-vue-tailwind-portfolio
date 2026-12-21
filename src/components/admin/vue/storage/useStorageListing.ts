import { computed, nextTick, onBeforeUnmount, onMounted, shallowRef, watch, type Ref } from 'vue'
import { recordSummary, type ModuleKey } from '@/components/admin/lib/collections'
import { buildMediaUsage } from '@/components/admin/lib/mediaUsage'
import type { AdminStore } from '@/components/admin/lib/store'
import { formatDateTime, mediaUrl } from '@/components/admin/lib/format'
import { copyWithNotice } from '@/components/admin/lib/clipboard'
import {
  browseStorage,
  type MediaAsset,
  type StorageFilter,
} from '@/lib/admin/mediaApi'
import {
  breadcrumbs,
  extensionOf,
  mediaName,
  parentPrefix,
  storageFolderLabel,
} from '@/lib/admin/storage'

export type StorageBrowserProps = {
  mode: 'manage' | 'pick'
  filter: StorageFilter
  rootPrefix: string
  initialPrefix: string
  currentPath: string
  allowSvg: boolean
  refreshToken: number
}

/**
 * Storage explorer listing, folder navigation, search/sort and media usage
 * lookup. Network work starts on mount (R-VUE-05), never during setup.
 */
export function useStorageListing(options: {
  props: () => StorageBrowserProps
  store: AdminStore
  resultsRegion: Ref<HTMLElement | null>
  select: (path: string) => void
  navigate: (module: ModuleKey, id: string | null) => void
}) {
  const prefix = shallowRef(options.props().initialPrefix || options.props().rootPrefix)
  const rows = shallowRef<MediaAsset[]>([])
  const folders = shallowRef<{ prefix: string; name: string }[]>([])
  const cursor = shallowRef<string | null>(null)
  const busy = shallowRef(false)
  const loaded = shallowRef(false)
  const error = shallowRef('')
  const search = shallowRef('')
  const sort = shallowRef<'name' | 'newest' | 'largest'>('name')
  const typeFilter = shallowRef<'all' | 'image' | 'svg' | 'file'>('all')
  const statusText = shallowRef('')
  const details = shallowRef<MediaAsset | null>(null)

  let requestId = 0
  let mounted = true
  let initialized = false
  let focusResults = false

  const isPick = computed(() => options.props().mode === 'pick')
  const crumbs = computed(() => breadcrumbs(prefix.value, options.props().rootPrefix))
  const showBreadcrumb = computed(() => crumbs.value.length > 1)
  const canGoUp = computed(() => prefix.value !== options.props().rootPrefix
    && prefix.value.length > options.props().rootPrefix.length)
  const query = computed(() => search.value.trim().toLocaleLowerCase())
  const visibleFolders = computed(() => [...folders.value]
    .filter((folder) => `${folder.name} ${storageFolderLabel(folder.prefix)}`.toLocaleLowerCase().includes(query.value))
    .sort((a, b) => storageFolderLabel(a.prefix).localeCompare(storageFolderLabel(b.prefix)))
    .map((folder) => ({ ...folder, label: storageFolderLabel(folder.prefix) })))
  const allowedItems = computed(() => rows.value
    .filter((asset) => options.props().allowSvg || !asset.path.toLowerCase().endsWith('.svg'))
    .filter((asset) => {
      if (typeFilter.value === 'all') return true
      const extension = extensionOf(asset.path).toLowerCase()
      if (typeFilter.value === 'svg') return extension === 'svg'
      if (typeFilter.value === 'file') return extension === 'pdf'
      return ['png', 'jpg', 'jpeg', 'webp', 'avif'].includes(extension)
    }))
  const visibleItems = computed(() => [...allowedItems.value]
    .filter((asset) => asset.path.toLocaleLowerCase().includes(query.value))
    .sort((a, b) => {
      if (sort.value === 'newest') return new Date(b.uploaded).getTime() - new Date(a.uploaded).getTime()
      if (sort.value === 'largest') return b.size - a.size
      return mediaName(a.path).localeCompare(mediaName(b.path))
    }))
  const mediaUsage = computed(() => buildMediaUsage(options.store.records))
  function usageFor(path: string) {
    return mediaUsage.value.get(path) ?? []
  }
  const isEmpty = computed(() => loaded.value && !busy.value && !folders.value.length && !allowedItems.value.length)
  const hasIncompatible = computed(() => rows.value.length > allowedItems.value.length)
  const noMatches = computed(() => loaded.value && (folders.value.length > 0 || allowedItems.value.length > 0)
    && !visibleFolders.value.length && !visibleItems.value.length)
  const emptyDescription = computed(() => (hasIncompatible.value ? 'No hay archivos válidos en esta carpeta.' : ''))

  function resetAndLoad(clear = false) {
    requestId++
    busy.value = false
    error.value = ''
    if (clear) {
      loaded.value = false
      rows.value = []
      folders.value = []
      cursor.value = null
    }
    void load()
  }

  async function load(more = false) {
    if (busy.value) return
    const run = ++requestId
    busy.value = true
    error.value = ''
    statusText.value = more ? 'Cargando más archivos…' : 'Cargando archivos…'
    try {
      const page = await browseStorage({
        prefix: prefix.value,
        filter: options.props().filter,
        cursor: more ? cursor.value ?? undefined : undefined,
      })
      if (!mounted || run !== requestId) return
      rows.value = more ? [...rows.value, ...page.items] : page.items
      folders.value = more
        ? [...new Map([...folders.value, ...page.folders].map((folder) => [folder.prefix, folder])).values()]
        : page.folders
      cursor.value = page.cursor
      loaded.value = true
      statusText.value = `${rows.value.length} ${rows.value.length === 1 ? 'archivo' : 'archivos'} y ${folders.value.length} ${folders.value.length === 1 ? 'carpeta' : 'carpetas'} cargados.`
      if (focusResults && !more) {
        focusResults = false
        await nextTick()
        options.resultsRegion.value?.focus()
      }
    } catch (cause) {
      if (mounted && run === requestId) {
        error.value = cause instanceof Error ? cause.message : 'No se pudo consultar el almacenamiento.'
        statusText.value = ''
        if (!more) {
          loaded.value = false
          rows.value = []
          folders.value = []
          cursor.value = null
        }
      }
    } finally {
      if (mounted && run === requestId) busy.value = false
    }
  }

  function initialize() {
    const props = options.props()
    prefix.value = props.initialPrefix || props.rootPrefix
    search.value = ''
    details.value = null
    focusResults = false
    resetAndLoad(true)
  }

  watch(() => options.props().refreshToken, () => resetAndLoad(false))
  watch(
    () => [options.props().rootPrefix, options.props().filter, options.props().initialPrefix] as const,
    ([root, , initial]) => {
      // Initial load is handled by onMounted; subsequent prop changes reset.
      if (!initialized) return
      prefix.value = initial || root
      search.value = ''
      details.value = null
      focusResults = false
      resetAndLoad(true)
    },
  )
  watch(() => options.props().currentPath, () => {
    if (details.value?.path === options.props().currentPath) details.value = null
  })

  function goTo(next: string) {
    if (next === prefix.value) return
    prefix.value = next
    search.value = ''
    details.value = null
    focusResults = true
    resetAndLoad(false)
  }

  function enterFolder(folder: { prefix: string; name: string }) {
    goTo(folder.prefix)
  }

  function goUp() {
    if (!canGoUp.value) return
    const parent = parentPrefix(prefix.value.slice(0, -1))
    const root = options.props().rootPrefix
    goTo(parent.length >= root.length ? parent : root)
  }

  function choose(asset: MediaAsset) {
    options.select(asset.path)
    details.value = null
  }

  function cardClick(asset: MediaAsset) {
    if (isPick.value) choose(asset)
    else details.value = asset
  }

  function copyPath(asset: MediaAsset) {
    void copyWithNotice(asset.path, options.store.notify, {
      success: 'Ruta copiada.',
      error: 'No se pudo copiar la ruta.',
    })
  }

  function openUsage(event: MouseEvent, module: ModuleKey, id: string) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    event.preventDefault()
    details.value = null
    options.navigate(module, id)
  }

  function referenceLabel(reference: string): string {
    const [collection, id] = reference.split('/')
    if (!collection || !id) return reference
    const list = options.store.records[collection as keyof typeof options.store.records]
    const row = list?.find((item) => item.id === id)
    if (!row) return id
    try {
      return recordSummary(collection as Parameters<typeof recordSummary>[0], row).label
    } catch {
      return id
    }
  }

  function focusOnResults() {
    focusResults = true
  }

  function setPrefixAndRefresh(target: string) {
    if (target !== prefix.value) {
      prefix.value = target
      search.value = ''
    }
    focusResults = true
    resetAndLoad(false)
  }

  onMounted(() => {
    initialized = true
    initialize()
  })

  onBeforeUnmount(() => {
    mounted = false
    requestId++
  })

  return {
    prefix,
    rows,
    folders,
    cursor,
    busy,
    loaded,
    error,
    search,
    sort,
    typeFilter,
    statusText,
    details,
    isPick,
    crumbs,
    showBreadcrumb,
    canGoUp,
    visibleFolders,
    visibleItems,
    isEmpty,
    hasIncompatible,
    noMatches,
    emptyDescription,
    usageFor,
    resetAndLoad,
    load,
    goTo,
    enterFolder,
    goUp,
    choose,
    cardClick,
    copyPath,
    openUsage,
    referenceLabel,
    focusOnResults,
    setPrefixAndRefresh,
    mediaUrl,
    formatDateTime,
  }
}
