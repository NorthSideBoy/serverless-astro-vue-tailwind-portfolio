import { computed, ref, shallowRef } from 'vue'
import type { AdminStore } from '@/components/admin/lib/store'
import { uploadStorage } from '@/lib/admin/mediaApi'
import {
  acceptForPrefix,
  baseNameOf,
  joinFolderPath,
  mediaName,
  sanitizeStorageName,
  uploadFormatHint,
} from '@/lib/admin/storage'
import type { useStorageListing } from './useStorageListing'

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024

/** Upload dialog state, validation and batch upload workflow. */
export function useStorageUpload(options: {
  store: AdminStore
  listing: ReturnType<typeof useStorageListing>
}) {
  const { listing, store } = options
  const uploadOpen = shallowRef(false)
  const uploadFiles = shallowRef<File[]>([])
  const uploadProgress = ref('')
  const uploadName = shallowRef('')
  const uploadFolder = shallowRef('')
  const uploadBase = shallowRef('images/')
  const uploadBusy = shallowRef(false)
  const uploadError = shallowRef('')

  const uploadTargetPrefix = computed(() => joinFolderPath(
    listing.prefix.value || uploadBase.value,
    uploadFolder.value,
  ))
  const uploadAccept = computed(() => acceptForPrefix(uploadTargetPrefix.value))
  const uploadHint = computed(() => uploadFormatHint(uploadTargetPrefix.value))
  const uploadDescription = computed(() => {
    if (!listing.prefix.value && !uploadFolder.value) return ''
    return `Destino: ${uploadTargetPrefix.value}`
  })

  function openUpload() {
    uploadBase.value = listing.prefix.value.startsWith('files/') ? 'files/' : 'images/'
    uploadFiles.value = []
    uploadName.value = ''
    uploadFolder.value = ''
    uploadError.value = ''
    uploadProgress.value = ''
    uploadOpen.value = true
  }

  function closeUpload() {
    if (uploadBusy.value) return
    uploadOpen.value = false
    uploadFiles.value = []
    uploadError.value = ''
    uploadProgress.value = ''
  }

  function setUploadFiles(files: File[]) {
    const previousName = uploadFiles.value.length === 1 ? baseNameOf(uploadFiles.value[0]!.name) : ''
    uploadFiles.value = files
    uploadError.value = ''
    if (files.length === 1 && (!uploadName.value || uploadName.value === previousName)) {
      uploadName.value = baseNameOf(files[0]!.name)
    } else if (files.length !== 1) {
      uploadName.value = ''
    }
  }

  function pickUpload(event: Event) {
    const input = event.target as HTMLInputElement
    const files = Array.from(input.files ?? [])
    input.value = ''
    setUploadFiles(files)
  }

  function showUploadError(message: string) {
    uploadError.value = message
  }

  async function submitUpload() {
    const files = uploadFiles.value
    if (!files.length || uploadBusy.value) return
    const tooBig = files.find((file) => !file.size || file.size > MAX_UPLOAD_BYTES)
    if (tooBig) {
      showUploadError(
        files.length === 1
          ? 'El archivo debe pesar entre 1 byte y 10 MB.'
          : `El archivo ${tooBig.name} supera los 10 MB o está vacío.`,
      )
      return
    }
    const targetPrefix = uploadTargetPrefix.value
    let names: string[]
    if (files.length === 1) {
      const name = sanitizeStorageName(uploadName.value || files[0]!.name)
      if (!name) {
        showUploadError('Usa solo letras, números, guiones y guiones bajos.')
        return
      }
      names = [name]
    } else {
      const used = new Set<string>()
      names = files.map((file, index) => {
        const base = sanitizeStorageName(baseNameOf(file.name)) || `archivo-${index + 1}`
        let candidate = base
        let sequence = 2
        while (used.has(candidate)) candidate = `${base}-${sequence++}`
        used.add(candidate)
        return candidate
      })
    }
    uploadBusy.value = true
    uploadError.value = ''
    const uploaded: string[] = []
    const failures: string[] = []
    try {
      for (const [index, file] of files.entries()) {
        uploadProgress.value = files.length > 1 ? `Subiendo ${index + 1} de ${files.length}…` : ''
        try {
          uploaded.push(await uploadStorage(file, { prefix: targetPrefix, name: names[index]! }))
        } catch (cause) {
          failures.push(`${file.name}: ${cause instanceof Error ? cause.message : 'no se pudo subir'}`)
        }
      }
      if (uploaded.length) {
        store.notify(uploaded.length === 1
          ? `Archivo subido: ${mediaName(uploaded[0]!)}.`
          : `${uploaded.length} archivos subidos.`)
        listing.setPrefixAndRefresh(targetPrefix)
      }
      if (failures.length) {
        uploadFiles.value = files.filter((file) => failures.some((failure) => failure.startsWith(`${file.name}:`)))
        showUploadError(failures.slice(0, 3).join(' · '))
      } else {
        uploadOpen.value = false
        uploadFiles.value = []
      }
    } finally {
      uploadBusy.value = false
      uploadProgress.value = ''
    }
  }

  return {
    uploadOpen,
    uploadFiles,
    uploadProgress,
    uploadName,
    uploadFolder,
    uploadBase,
    uploadBusy,
    uploadError,
    uploadTargetPrefix,
    uploadAccept,
    uploadHint,
    uploadDescription,
    pickUpload,
    openUpload,
    closeUpload,
    setUploadFiles,
    submitUpload,
  }
}
