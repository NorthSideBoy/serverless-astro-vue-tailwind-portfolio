import { computed, onBeforeUnmount, shallowRef } from 'vue'
import type { AdminStore } from '@/components/admin/lib/store'
import { mediaUrl } from '@/components/admin/lib/format'
import {
  MediaApiError,
  deleteMedia,
  renameStorage,
  replaceStorage,
  type MediaAsset,
} from '@/lib/admin/mediaApi'
import {
  acceptForPath,
  baseNameOf,
  extensionOf,
  isImageAsset,
  parentPrefix,
  sanitizeStorageName,
} from '@/lib/admin/storage'
import type { useStorageListing } from './useStorageListing'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024
export const PREVIOUS_VERSION_NOTICE = 'La ruta anterior se conserva hasta que la borres después de publicar el sitio. Al borrarla se moverá a la papelera.'

/** Rename, replace and delete workflows for one selected storage asset. */
export function useStorageAssetActions(options: {
  store: AdminStore
  listing: ReturnType<typeof useStorageListing>
  currentPath: () => string
  selected: (path: string) => void
  trashed: () => void
}) {
  const { listing, store } = options
  const renameOpen = shallowRef(false)
  const renameSource = shallowRef<MediaAsset | null>(null)
  const renameName = shallowRef('')
  const renameBusy = shallowRef(false)
  const renameError = shallowRef('')

  const replaceOpen = shallowRef(false)
  const replaceSource = shallowRef<MediaAsset | null>(null)
  const replaceFile = shallowRef<File | null>(null)
  const replacePreview = shallowRef('')
  const replaceBusy = shallowRef(false)
  const replaceError = shallowRef('')

  const removeOpen = shallowRef(false)
  const removeSource = shallowRef<MediaAsset | null>(null)
  const removeBusy = shallowRef(false)
  const removeError = shallowRef('')

  const renameExtension = computed(() => (renameSource.value ? extensionOf(renameSource.value.path) : ''))
  const replaceAccept = computed(() => (replaceSource.value ? acceptForPath(replaceSource.value.path) : ''))
  const replaceCurrentSrc = computed(() => (replaceSource.value ? mediaUrl(replaceSource.value.path) : ''))

  function startRename(asset: MediaAsset) {
    listing.details.value = null
    renameSource.value = asset
    renameName.value = baseNameOf(asset.path)
    renameError.value = ''
    renameOpen.value = true
  }

  function closeRename() {
    if (renameBusy.value) return
    renameOpen.value = false
    renameSource.value = null
    renameError.value = ''
  }

  async function submitRename() {
    const source = renameSource.value
    if (!source || renameBusy.value) return
    const name = sanitizeStorageName(renameName.value)
    if (!name) {
      renameError.value = 'Usa solo letras, números, guiones y guiones bajos.'
      return
    }
    const target = `${parentPrefix(source.path)}${name}.${extensionOf(source.path)}`
    if (target === source.path) {
      closeRename()
      return
    }
    renameBusy.value = true
    renameError.value = ''
    try {
      const result = await renameStorage(source.path, target)
      store.notify(result.retainedOriginal
        ? result.referencesUpdated
          ? `Archivo renombrado. Se actualizaron ${result.referencesUpdated} ${result.referencesUpdated === 1 ? 'uso' : 'usos'}; la ruta anterior se conserva hasta que la borres después de publicar el sitio.`
          : 'Archivo renombrado. La ruta anterior se conserva hasta que la borres después de publicar el sitio.'
        : 'Archivo renombrado.')
      renameOpen.value = false
      renameSource.value = null
      listing.focusOnResults()
      listing.resetAndLoad(false)
    } catch (cause) {
      renameError.value = cause instanceof Error ? cause.message : 'No se pudo renombrar el archivo.'
    } finally {
      renameBusy.value = false
    }
  }

  function startReplace(asset: MediaAsset) {
    listing.details.value = null
    replaceSource.value = asset
    replaceFile.value = null
    releaseReplacePreview()
    replaceError.value = ''
    replaceOpen.value = true
  }

  function closeReplace() {
    if (replaceBusy.value) return
    replaceOpen.value = false
    replaceSource.value = null
    replaceFile.value = null
    replaceError.value = ''
    releaseReplacePreview()
  }

  function releaseReplacePreview() {
    if (replacePreview.value) URL.revokeObjectURL(replacePreview.value)
    replacePreview.value = ''
  }

  function setReplaceFile(file: File | null) {
    replaceFile.value = file
    replaceError.value = ''
    releaseReplacePreview()
    if (file && isImageAsset(file.name)) replacePreview.value = URL.createObjectURL(file)
  }

  async function submitReplace() {
    const source = replaceSource.value
    const file = replaceFile.value
    if (!source || !file || replaceBusy.value) return
    if (!file.size || file.size > MAX_UPLOAD_BYTES) {
      replaceError.value = 'El archivo supera los 10 MB.'
      return
    }
    replaceBusy.value = true
    replaceError.value = ''
    try {
      const result = await replaceStorage(source.path, file)
      store.notify(result.retainedOriginal
        ? result.referencesUpdated
          ? `Archivo reemplazado. Se actualizaron ${result.referencesUpdated} ${result.referencesUpdated === 1 ? 'uso' : 'usos'}; la ruta anterior se conserva hasta que la borres después de publicar el sitio.`
          : 'Archivo reemplazado. La ruta anterior se conserva hasta que la borres después de publicar el sitio.'
        : 'Archivo reemplazado.')
      if (options.currentPath() === source.path) options.selected(result.path)
      replaceOpen.value = false
      replaceSource.value = null
      replaceFile.value = null
      releaseReplacePreview()
      listing.focusOnResults()
      listing.resetAndLoad(false)
    } catch (cause) {
      replaceError.value = cause instanceof Error ? cause.message : 'No se pudo reemplazar el archivo.'
    } finally {
      replaceBusy.value = false
    }
  }

  function startDelete(asset: MediaAsset) {
    listing.details.value = null
    removeSource.value = asset
    removeError.value = ''
    removeOpen.value = true
  }

  function closeDelete() {
    if (removeBusy.value) return
    removeOpen.value = false
    removeSource.value = null
    removeError.value = ''
  }

  async function submitDelete() {
    const source = removeSource.value
    if (!source || removeBusy.value) return
    removeBusy.value = true
    removeError.value = ''
    try {
      const result = await deleteMedia(source.path)
      store.notify(result.trashKey
        ? 'Archivo movido a la papelera. Se eliminará definitivamente en 30 días.'
        : 'Archivo eliminado.')
      if (result.trashKey) options.trashed()
      removeOpen.value = false
      removeSource.value = null
      listing.focusOnResults()
      listing.resetAndLoad(false)
    } catch (cause) {
      if (cause instanceof MediaApiError && cause.references.length) {
        const labels = [...new Set(cause.references.map(listing.referenceLabel))]
        removeError.value = `No se puede eliminar: está en uso en ${labels.length} ${labels.length === 1 ? 'contenido' : 'contenidos'} (${labels.join(', ')}).`
      } else {
        removeError.value = cause instanceof Error ? cause.message : 'No se pudo eliminar el archivo.'
      }
    } finally {
      removeBusy.value = false
    }
  }

  onBeforeUnmount(() => {
    if (replacePreview.value) URL.revokeObjectURL(replacePreview.value)
  })


  return {
    renameOpen,
    renameSource,
    renameName,
    renameBusy,
    renameError,
    renameExtension,
    replaceOpen,
    replaceSource,
    replaceFile,
    replacePreview,
    replaceBusy,
    replaceError,
    replaceAccept,
    replaceCurrentSrc,
    removeOpen,
    removeSource,
    removeBusy,
    removeError,
    startRename,
    closeRename,
    submitRename,
    startReplace,
    closeReplace,
    setReplaceFile,
    submitReplace,
    startDelete,
    closeDelete,
    submitDelete,
  }
}
