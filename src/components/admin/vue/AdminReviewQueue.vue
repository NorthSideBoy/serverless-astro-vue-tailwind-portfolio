<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { adminRecordHref } from '@/components/admin/lib/collections'
import { useMediaPending } from '@/components/admin/lib/mediaPending'
import { asRecord, asString, asStringArray, normalizeSearch } from '@/components/admin/lib/shared'
import { PENDING_PUBLISH_HINT, isRecordPendingPublish } from '@/components/admin/lib/publish'
import { formatDate, formatDateTime } from '@/components/admin/lib/format'
import { errorFor as fieldError, fieldErrors, issueSummary, issuesFor, type FieldErrors } from '@/components/admin/lib/validation'
import { focusFirstInvalid } from '@/components/admin/lib/focus'
import { nextReviewOrder, reviewDraft, reviewTimestampMillis, sortReviewsForPublication } from '@/components/admin/lib/reviews'
import { REVIEW_LIMITS } from '@/data/reviews'
import { describeAdminError } from '@/lib/admin/errors'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminLoading from './ui/AdminLoading.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import AdminDialog from './ui/AdminDialog.vue'
import AdminFormSection from './editors/AdminFormSection.vue'
import AdminField from './fields/AdminField.vue'
import AdminRelationPicker from './fields/AdminRelationPicker.vue'
import AdminMediaField from './fields/AdminMediaField.vue'
import RatingInput from '@/components/reviews/vue/RatingInput.vue'
import { checkMediaIssues } from '@/lib/admin/media'
import { imagePreviewLabel } from '@/components/admin/lib/imageLabels'
import { isImageFocus, isImageZoom, normalizeImageFocus, normalizeImageZoom, type ImageFocus } from '@/data/imageFocus'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import type { AdminRecord } from '@/lib/admin/validation'
import { isDesktopViewport } from '@/components/admin/lib/viewport'
import AdminMasterDetail from './AdminMasterDetail.vue'

const AdminPreviewPane = defineAsyncComponent(() => import('./AdminPreviewPane.vue'))
const AdminOrderDialog = defineAsyncComponent(() => import('./AdminOrderDialog.vue'))

const props = defineProps<{ selectedId: string | null }>()
const emit = defineEmits<{
  select: [id: string | null, options?: { replace?: boolean }]
  back: []
  dirty: [value: boolean]
}>()
const store = useAdminStore()
const mediaPending = useMediaPending()

const filter = ref<'pending' | 'approved' | 'all'>('pending')
const search = ref('')
const busy = ref(false)
const errorMessage = ref('')
const savedMessage = ref('')
const showErrors = ref(false)
const resetOpen = ref(false)
const orderOpen = ref(false)
const approveOpen = ref(false)
const deleteOpen = ref(false)
const deleteBusy = ref(false)
const deleteError = ref('')

const draft = reactive<{
  rating: number | null
  quote: string
  experienceIds: string[]
  projectIds: string[]
  photo: string | null
  photoFocus: ImageFocus | null
  photoZoom: number | null
}>({
  rating: null,
  quote: '',
  experienceIds: [],
  projectIds: [],
  photo: null,
  photoFocus: null,
  photoZoom: null,
})
const baseline = ref('')
let filterInitialized = false

const pendingRows = computed(() => store.records.reviews
  .filter((row) => asRecord(row.data).approved !== true)
  .sort((left, right) => reviewTimestampMillis(asRecord(right.data).createdAt) - reviewTimestampMillis(asRecord(left.data).createdAt)))

const approvedRows = computed(() => sortReviewsForPublication(
  store.records.reviews.filter((row) => asRecord(row.data).approved === true),
))

const allRows = computed(() => sortReviewsForPublication(store.records.reviews))

const relationNames = (data: Record<string, unknown>): string[] => {
  const experienceIds = Array.isArray(data.experienceIds) ? data.experienceIds.map(String) : []
  const projectIds = Array.isArray(data.projectIds) ? data.projectIds.map(String) : []
  return [
    ...experienceIds.map((id) => {
      const row = store.experiencesById.value.get(id)
      return row ? asString(asRecord(row.data).org) : ''
    }),
    ...projectIds.map((id) => {
      const row = store.projectsById.value.get(id)
      if (!row) return ''
      const title = asRecord(asRecord(row.data).title)
      return asString(title.es) || asString(title.en)
    }),
  ].filter(Boolean)
}

const rows = computed(() => {
  const base = filter.value === 'pending' ? pendingRows.value : filter.value === 'approved' ? approvedRows.value : allRows.value
  const query = normalizeSearch(search.value.trim())
  if (!query) return base
  return base.filter((row) => {
    const data = asRecord(row.data)
    const author = asRecord(data.author)
    return normalizeSearch([
      asString(author.name),
      asString(author.email),
      asString(data.quote),
      ...relationNames(data),
    ].join(' ')).includes(query)
  })
})

const pendingCount = computed(() => pendingRows.value.length)
const approvedCount = computed(() => approvedRows.value.length)
const selected = computed(() => store.records.reviews.find((row) => row.id === props.selectedId) ?? null)
const loading = computed(() => store.states.reviews.status === 'loading' && !store.records.reviews.length)
const showDetail = computed(() => Boolean(selected.value || (props.selectedId && loading.value)))
const loadError = computed(() => store.states.reviews.error)
const emptyDescription = computed(() => {
  if (search.value.trim()) return 'Ajusta la búsqueda o limpia el filtro.'
  if (filter.value === 'pending') return 'Las nuevas reseñas aparecerán aquí.'
  if (filter.value === 'approved') return 'Aprueba una reseña para verla aquí.'
  return 'Las reseñas aparecerán aquí.'
})

const selectedData = computed(() => selected.value ? asRecord(selected.value.data) : {})
const wasApproved = computed(() => selectedData.value.approved === true)
const editorial = computed(() => selectedData.value.source === 'editorial')
const contentDirty = computed(() => JSON.stringify(draftState()) !== baseline.value)
const pendingChanges = computed(() => contentDirty.value || mediaPending.count.value > 0)
const approvedPosition = computed(() => {
  if (!selected.value) return 0
  const index = approvedRows.value.findIndex((row) => row.id === selected.value!.id)
  return index >= 0 ? index + 1 : 0
})

const previewData = computed(() => ({
  ...selectedData.value,
  author: editorial.value
    ? {
        ...asRecord(selectedData.value.author),
        ...(draft.photo ? { photo: draft.photo } : { photo: undefined }),
        photoFocus: draft.photoFocus ?? undefined,
        photoZoom: draft.photoZoom ?? undefined,
      }
    : selectedData.value.author,
  rating: draft.rating ?? 0,
  quote: draft.quote.trim(),
  experienceIds: [...draft.experienceIds],
  projectIds: [...draft.projectIds],
  approved: wasApproved.value,
}))

const validationIssues = computed(() => selected.value ? issuesFor('reviews', previewData.value) : [])
const editableIssues = computed(() => validationIssues.value.filter((issue) => {
  const first = String(issue.path[0] ?? '')
  return first === 'rating' || first === 'quote' || first === 'experienceIds' || first === 'projectIds'
    || (editorial.value && issue.path.join('.') === 'author.photo')
}))
const otherIssues = computed(() => validationIssues.value.filter((issue) => !editableIssues.value.includes(issue)))
const errorMap = computed<FieldErrors>(() => fieldErrors(validationIssues.value))

function errorFor(path: string): string {
  return showErrors.value ? fieldError(errorMap.value, path) : ''
}

function draftState() {
  return {
    rating: draft.rating,
    quote: draft.quote,
    experienceIds: draft.experienceIds,
    projectIds: draft.projectIds,
    ...(editorial.value ? {
      photo: draft.photo,
      photoFocus: draft.photoFocus,
      photoZoom: draft.photoZoom,
    } : {}),
  }
}

function editorialPhotoFocus(data: Record<string, unknown>): ImageFocus | null {
  const author = asRecord(data.author)
  return isImageFocus(author.photoFocus) ? normalizeImageFocus(author.photoFocus) : null
}

function editorialPhotoZoom(data: Record<string, unknown>): number | null {
  const author = asRecord(data.author)
  return isImageZoom(author.photoZoom) ? normalizeImageZoom(author.photoZoom) : null
}

function resetDraft(row: AdminRecord | null) {
  const next = row ? reviewDraft(row) : { rating: null, quote: '', experienceIds: [], projectIds: [] }
  draft.rating = next.rating
  draft.quote = next.quote
  draft.experienceIds = [...next.experienceIds]
  draft.projectIds = [...next.projectIds]
  const isEditorial = row && asRecord(row.data).source === 'editorial'
  draft.photo = isEditorial ? asString(asRecord(asRecord(row.data).author).photo) || null : null
  draft.photoFocus = isEditorial ? editorialPhotoFocus(row.data) : null
  draft.photoZoom = isEditorial ? editorialPhotoZoom(row.data) : null
  baseline.value = JSON.stringify(draftState())
  showErrors.value = false
  errorMessage.value = ''
  savedMessage.value = ''
}

watch(() => selected.value?.id ?? null, (id) => {
  const row = id ? store.records.reviews.find((entry) => entry.id === id) ?? null : null
  if (!filterInitialized && row) {
    filter.value = asRecord(row.data).approved === true ? 'approved' : 'pending'
    filterInitialized = true
  }
  resetDraft(row)
}, { immediate: true })

watch(filter, () => {
  filterInitialized = true
  if (selected.value && !rows.value.some((row) => row.id === selected.value!.id)) emit('select', null)
})

watch(
  () => [
    props.selectedId,
    filter.value,
    store.states.reviews.status,
    rows.value.map((row) => row.id).join('|'),
  ] as const,
  () => {
    if (props.selectedId) return
    if (store.states.reviews.status !== 'ready') return
    if (!isDesktopViewport()) return
    const first = rows.value[0]
    if (first) emit('select', first.id, { replace: true })
  },
  { immediate: true, flush: 'post' },
)

watch(pendingChanges, (value) => emit('dirty', value), { immediate: true })
watch(contentDirty, (dirty) => { if (dirty) savedMessage.value = '' })
watch(draft, () => { errorMessage.value = '' }, { deep: true })
onBeforeUnmount(() => emit('dirty', false))

function authorOf(row: AdminRecord) {
  const author = asRecord(asRecord(row.data).author)
  return {
    name: asString(author.name) || 'Autor sin nombre',
    email: asString(author.email),
    roles: asStringArray(author.roles),
    provider: asString(author.provider),
  }
}

const publishMarkerStatus = computed(() => store.publishStatusError.value ? null : store.publishStatus.value)

function pendingPublish(row: AdminRecord): boolean {
  return asRecord(row.data).approved === true && isRecordPendingPublish(row, publishMarkerStatus.value)
}

function sourceLabel(row: AdminRecord): string {
  return asRecord(row.data).source === 'editorial' ? 'Editorial' : 'Visitante'
}

function localeLabel(row: AdminRecord): string {
  return asRecord(row.data).locale === 'en' ? 'Inglés' : 'Español'
}

function nextIdAfterStatusChange(approved: boolean): string | null | undefined {
  if (filter.value === 'pending' && approved) return pendingRows.value[0]?.id ?? null
  if (filter.value === 'approved' && !approved) return approvedRows.value[0]?.id ?? null
  return undefined
}

async function save(nextApproved?: boolean) {
  if (!selected.value || busy.value) return
  showErrors.value = true
  errorMessage.value = ''
  savedMessage.value = ''

  if (mediaPending.count.value) {
    errorMessage.value = 'Termina o cancela la carga de la foto antes de guardar.'
    return
  }
  if (validationIssues.value.length) {
    errorMessage.value = 'Revisa los campos marcados antes de guardar.'
    await nextTick()
    await focusFirstInvalid()
    return
  }

  const row = selected.value
  const approvedBefore = wasApproved.value
  const targetApproved = nextApproved ?? approvedBefore
  const order = targetApproved && !approvedBefore ? nextReviewOrder(store.records.reviews) : undefined
  busy.value = true
  try {
    if (editorial.value && draft.photo) {
      const mediaIssues = await checkMediaIssues({ author: { photo: draft.photo } })
      if (mediaIssues.length) throw new Error(mediaIssues[0]!.message)
    }
    const saved = await store.saveReview(row.id, {
      ...(draft.rating === null ? {} : { rating: draft.rating }),
      quote: draft.quote.trim(),
      experienceIds: [...draft.experienceIds],
      projectIds: [...draft.projectIds],
      approved: targetApproved,
      ...(editorial.value ? {
        photo: draft.photo,
        photoFocus: draft.photo ? draft.photoFocus : null,
        photoZoom: draft.photo ? draft.photoZoom : null,
      } : {}),
      ...(order === undefined ? {} : { order }),
    }, row.data)
    const next = reviewDraft(saved)
    draft.rating = next.rating
    draft.quote = next.quote
    draft.experienceIds = [...next.experienceIds]
    draft.projectIds = [...next.projectIds]
    draft.photo = editorial.value ? asString(asRecord(asRecord(saved.data).author).photo) || null : null
    draft.photoFocus = editorial.value ? editorialPhotoFocus(saved.data) : null
    draft.photoZoom = editorial.value ? editorialPhotoZoom(saved.data) : null
    baseline.value = JSON.stringify(draftState())
    showErrors.value = false
    savedMessage.value = targetApproved && !approvedBefore
      ? 'Reseña aprobada. Se mostrará en el sitio en la próxima actualización.'
      : approvedBefore && !targetApproved
        ? 'Cambios guardados. La reseña vuelve a pendientes.'
        : 'Cambios guardados.'
    store.notify(savedMessage.value, 'success')
    if (targetApproved !== approvedBefore) {
      const nextId = nextIdAfterStatusChange(targetApproved)
      if (nextId !== undefined) emit('select', nextId)
    }
  } catch (cause) {
    errorMessage.value = describeAdminError(cause, 'No se pudo guardar la reseña.')
  } finally {
    busy.value = false
  }
}

function requestUnapprove() {
  if (!selected.value || busy.value) return
  if (mediaPending.count.value) {
    errorMessage.value = 'Termina o cancela la carga de la foto antes de guardar.'
    return
  }
  resetOpen.value = true
}

function requestSave() {
  if (!selected.value || !pendingChanges.value) return
  if (mediaPending.count.value) {
    errorMessage.value = 'Termina o cancela la carga de la foto antes de guardar.'
    return
  }
  if (validationIssues.value.length) {
    void save(false)
    return
  }
  if (wasApproved.value) {
    resetOpen.value = true
    return
  }
  void save(false)
}

function confirmReset() {
  resetOpen.value = false
  void save(false)
}

function retry() {
  void store.loadCollection('reviews', true)
}

function openReview(event: MouseEvent, id: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('select', id)
}

function requestDelete() {
  if (!selected.value) return
  deleteError.value = ''
  deleteOpen.value = true
}

async function confirmDelete() {
  const row = selected.value
  if (!row || deleteBusy.value) return
  deleteBusy.value = true
  deleteError.value = ''
  try {
    await store.removePrivate('reviews', row.id, row.data)
    deleteOpen.value = false
    store.notify('Reseña eliminada.', 'success')
    emit('select', null)
  } catch (cause) {
    deleteError.value = describeAdminError(cause, 'No se pudo eliminar la reseña.')
  } finally {
    deleteBusy.value = false
  }
}

function onPhotoChange(value: string) {
  draft.photo = value || null
  if (!value) {
    draft.photoFocus = null
    draft.photoZoom = null
  }
}

function onPhotoFocus(value: ImageFocus) {
  if (draft.photo) draft.photoFocus = value
}

function onPhotoZoom(value: number) {
  if (draft.photo) draft.photoZoom = value
}

function toIds(value: string[] | string | null): string[] {
  if (Array.isArray(value)) return value
  return value ? [value] : []
}
</script>

<template>
  <AdminMasterDetail
    :show-detail="showDetail"
    heading="Reseñas"
    list-label="Cola de reseñas"
    detail-label="Detalle de la reseña"
    :active-key="selected?.id ?? null"
    focus-selector="[data-review-title]"
  >
    <template #list>
      <header class="border-b border-line px-4 py-3">
        <h1 class="font-display text-[19px] font-semibold tracking-[-0.02em] text-ink">Reseñas</h1>
        <p class="mt-1 text-[12px] text-muted">Moderación y orden de publicación.</p>
        <div class="mt-3 flex flex-wrap items-center gap-1.5">
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'pending' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'pending'" @click="filter = 'pending'">Pendientes {{ pendingCount }}</button>
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'approved' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'approved'" @click="filter = 'approved'">Aprobadas {{ approvedCount }}</button>
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'all' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'all'" @click="filter = 'all'">Todas</button>
        </div>
        <p class="sr-only" role="status">{{ rows.length }} {{ rows.length === 1 ? 'reseña visible' : 'reseñas visibles' }}.</p>
        <label class="relative mt-3 block">
          <span class="sr-only">Buscar reseñas</span>
          <UiIcon name="search" :size="14" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input v-model="search" type="search" class="admin-control admin-control--search w-full text-[12.5px]" placeholder="Autor, texto o relación" />
        </label>
        <button
          v-if="approvedCount > 0"
          type="button"
          class="admin-btn admin-btn--quiet admin-btn--sm admin-btn--start mt-2 w-full disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="busy || pendingChanges"
          title="Cambiar el orden de las reseñas aprobadas."
          :aria-describedby="pendingChanges ? 'admin-review-order-guard-hint' : undefined"
          @click="orderOpen = true"
        >
          <UiIcon name="grip-vertical" :size="13" /> Ordenar aprobadas
        </button>
        <p v-if="pendingChanges" id="admin-review-order-guard-hint" class="mt-1 text-[12px] text-muted">Guarda o descarta los cambios antes de reordenar.</p>
      </header>

      <div class="admin-scroll min-h-0 flex-1 overflow-y-auto">
        <AdminLoading v-if="loading" label="Cargando reseñas…" />
        <div v-else-if="loadError" class="p-4">
          <p class="text-[12px] text-danger" role="alert">{{ describeAdminError(new Error(loadError), 'No se pudieron cargar las reseñas.') }}</p>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm mt-2" @click="retry">Reintentar</button>
        </div>
        <ul v-else-if="rows.length" class="divide-y divide-line">
          <li v-for="row in rows" :key="row.id">
            <a :href="adminRecordHref('reviews', row.id)" class="admin-row block w-full px-4 py-3 text-left" :data-active="selectedId === row.id ? 'true' : undefined" :aria-current="selectedId === row.id ? 'true' : undefined" @click="openReview($event, row.id)">
              <span class="flex items-start justify-between gap-2">
                <span class="min-w-0">
                  <span class="block truncate text-[13px] font-semibold text-ink">{{ authorOf(row).name }}</span>
                  <span class="mt-0.5 block truncate text-[12px] text-muted">{{ asString(asRecord(row.data).quote) }}</span>
                </span>
                <AdminStatusBadge :label="asRecord(row.data).approved === true ? 'Aprobada' : 'Pendiente'" :tone="asRecord(row.data).approved === true ? 'live' : 'pending'" />
              </span>
              <span v-if="relationNames(asRecord(row.data)).length" class="mt-1 block truncate text-[12px] text-muted">
                {{ relationNames(asRecord(row.data)).join(' · ') }}
              </span>
              <span class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
                <span>{{ formatDate(asRecord(row.data).createdAt) }}</span>
                <span>{{ asRecord(row.data).locale === 'en' ? 'EN' : 'ES' }}</span>
                <span v-if="typeof asRecord(row.data).rating === 'number'">{{ asRecord(row.data).rating }}/5</span>
                <span v-if="asRecord(row.data).source === 'editorial'">Editorial</span>
                <span v-if="pendingPublish(row)" class="border border-soft/40 bg-soft/[0.05] px-1 py-0.5 text-soft" :title="PENDING_PUBLISH_HINT">Sin publicar</span>
              </span>
            </a>
          </li>
        </ul>
        <div v-else class="p-3">
          <AdminEmptyState
            :icon="filter === 'pending' ? 'check-check' : 'star'"
            :title="search.trim() ? 'Ninguna reseña coincide' : filter === 'pending' ? 'No hay reseñas pendientes' : filter === 'approved' ? 'No hay reseñas aprobadas' : 'No hay reseñas'"
            :description="emptyDescription"
            compact
          />
        </div>
      </div>
    </template>

    <template #detail>
      <div v-if="selected" class="flex min-h-full flex-col">
        <header class="z-10 flex flex-wrap items-center justify-between gap-3 border-b border-line bg-page/95 px-4 py-3 backdrop-blur md:px-6 lg:sticky lg:top-0">
          <div class="flex min-w-0 items-start gap-2">
            <button type="button" class="admin-icon-btn admin-desktop-hide mt-0.5" aria-label="Volver a la lista" @click="emit('back')"><UiIcon name="arrow-left" :size="16" /></button>
            <div class="min-w-0">
              <h2 data-review-title tabindex="-1" class="mt-1 truncate font-display text-[20px] font-semibold tracking-[-0.02em] text-ink outline-none">{{ authorOf(selected).name }}</h2>
              <div class="mt-1 flex flex-wrap items-center gap-2">
                <AdminStatusBadge :label="wasApproved ? 'Aprobada' : 'Pendiente'" :tone="wasApproved ? 'live' : 'pending'" />
                <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{{ localeLabel(selected) }} · {{ formatDateTime(asRecord(selected.data).createdAt) }} · {{ typeof selectedData.rating === 'number' ? `${selectedData.rating}/5` : 'Sin valoración' }}</span>
                <span v-if="wasApproved && approvedPosition" class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Posición {{ approvedPosition }} de {{ approvedCount }}</span>
                <span v-if="selected && pendingPublish(selected)" class="border border-soft/40 bg-soft/[0.05] px-1.5 py-0.5 font-mono text-[11px] uppercase tracking-[0.05em] text-soft" :title="PENDING_PUBLISH_HINT">Sin publicar</span>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button v-if="wasApproved" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" @click="requestUnapprove">Devolver a pendientes</button>
            <button v-else type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy" @click="approveOpen = true"><UiIcon name="check" :size="13" /> Aprobar reseña</button>
            <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="busy" aria-label="Eliminar reseña" @click="requestDelete"><UiIcon name="trash" :size="13" /> Eliminar</button>
          </div>
        </header>

        <div class="admin-document-form grid min-h-0 flex-1 2xl:grid-cols-[minmax(0,1fr)_minmax(24rem,0.78fr)]">
          <div class="admin-sheet mx-auto w-full min-w-0">
            <p v-if="errorMessage" class="mb-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger outline-none" role="alert" tabindex="-1" data-validation-summary>{{ errorMessage }}</p>
            <p v-if="savedMessage && !contentDirty" class="mb-3 flex items-center gap-2 border border-status/40 bg-status/[0.04] px-3 py-2 text-[12px] text-[color:var(--admin-status-ink)]" role="status"><UiIcon name="circle-check" :size="13" /> {{ savedMessage }}</p>
            <p v-if="wasApproved && contentDirty" class="mb-3 border border-soft/35 bg-soft/[0.04] px-3 py-2 text-[12px] leading-relaxed text-muted" role="status">
              Guardar los cambios devolverá la reseña a pendientes.
            </p>

            <div>
              <AdminFormSection title="Autor">
                <div class="grid gap-1.5 text-[13px]">
                  <a v-if="authorOf(selected).email" :href="`mailto:${authorOf(selected).email}`" class="break-all text-soft underline decoration-soft/40 underline-offset-4">{{ authorOf(selected).email }}</a>
                  <p class="text-muted">{{ authorOf(selected).roles.join(' · ') || 'Sin roles' }} · {{ authorOf(selected).provider || 'Google' }}</p>
                </div>
                <div v-if="editorial" class="border-t border-line pt-3">
                  <AdminMediaField
                    :key="selected.id"
                    label="Foto editorial"
                    scope="reviews"
                    optional
                    :model-value="draft.photo ?? ''"
                    :error="errorFor('author.photo')"
                    preview-ratio="1 / 1"
                    preview-fit="cover"
                    :preview-badge="imagePreviewLabel({ aspect: '1/1', fit: 'cover', purpose: 'Avatar' })"
                    :focus="draft.photoFocus ?? undefined"
                    :zoom="draft.photoZoom ?? undefined"
                    editable-frame
                    frame-max-width="15rem"
                    :recommended-width="144"
                    @update:model-value="onPhotoChange"
                    @update:focus="onPhotoFocus"
                    @update:zoom="onPhotoZoom"
                  />
                </div>
              </AdminFormSection>

              <AdminFormSection title="Testimonio">
                <div>
                  <RatingInput
                    v-model="draft.rating"
                    class="mb-5"
                    label="Valoración"
                    hint="De 1 a 5 estrellas. Las reseñas antiguas pueden quedar sin valoración."
                    option-label="{n} de 5 estrellas"
                    :invalid="Boolean(errorFor('rating'))"
                    :error-message="errorFor('rating')"
                  />
                  <AdminField label="Texto" required :error="errorFor('quote')" :hint="`${draft.quote.trim().length}/${REVIEW_LIMITS.quoteMax}${draft.quote.trim().length < REVIEW_LIMITS.quoteMin ? ` · Mínimo ${REVIEW_LIMITS.quoteMin} caracteres` : ''}`">
                    <textarea
                      v-model="draft.quote"
                      rows="6"
                      :maxlength="REVIEW_LIMITS.quoteMax"
                      class="admin-control w-full text-[14px] leading-relaxed"
                      :class="errorFor('quote') ? 'admin-control--invalid' : ''"
                      :aria-invalid="Boolean(errorFor('quote'))"
                    />
                  </AdminField>
                  <p class="mt-2 text-[12px] text-muted">{{ sourceLabel(selected) }} · #{{ asString(selectedData.anchorId) }}</p>
                </div>
              </AdminFormSection>

              <AdminFormSection title="Relaciones" :hint="`Hasta ${REVIEW_LIMITS.relationsMax} en total.`">
                <div class="admin-pair">
                  <AdminRelationPicker
                    label="Experiencias"
                    collection="experience"
                    :model-value="draft.experienceIds"
                    :max="Math.max(0, REVIEW_LIMITS.relationsMax - draft.projectIds.length)"
                    :error="errorFor('experienceIds')"
                    optional
                    @update:model-value="draft.experienceIds = toIds($event)"
                  />
                  <AdminRelationPicker
                    label="Proyectos"
                    collection="projects"
                    :model-value="draft.projectIds"
                    :max="Math.max(0, REVIEW_LIMITS.relationsMax - draft.experienceIds.length)"
                    :error="errorFor('projectIds')"
                    optional
                    @update:model-value="draft.projectIds = toIds($event)"
                  />
                </div>
              </AdminFormSection>

              <p v-if="otherIssues.length" class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] leading-relaxed text-danger" role="alert">
                {{ issueSummary(otherIssues) }}
                <span class="mt-1 block font-mono text-[11px] uppercase tracking-[0.06em] text-danger/80">Estos datos no se editan aquí.</span>
              </p>

              <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
                <span class="flex items-center gap-2 text-[12px] text-muted">
                  <span v-if="contentDirty" class="h-1.5 w-1.5 rounded-full bg-soft" aria-hidden="true" />
                   {{ pendingChanges ? 'Cambios sin guardar' : 'Sin cambios' }}
                </span>
                 <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy || !pendingChanges" @click="requestSave">
                   <Spinner v-if="busy" size="xs" /><UiIcon v-else name="save" :size="13" /> {{ busy ? 'Guardando…' : 'Guardar cambios' }}
                </button>
              </div>
            </div>
          </div>

          <AdminPreviewPane collection="reviews" :data="previewData" :id="selected.id" :closable="false" class="border-t border-line 2xl:border-l 2xl:border-t-0" />
        </div>
      </div>
       <AdminLoading v-else-if="loading && selectedId" label="Cargando reseña…" />
       <div v-else class="flex min-h-[calc(100dvh-3.25rem)] items-center justify-center p-6">
        <AdminEmptyState icon="star" title="Sin reseñas para mostrar" :description="filter === 'pending' ? 'Las nuevas reseñas aparecerán aquí para moderarlas.' : 'Selecciona una reseña de la lista.'" />
      </div>
    </template>

    <template #dialogs>
      <AdminDialog
        :open="approveOpen"
      title="Aprobar reseña"
      size="sm"
      @close="approveOpen = false"
    >
      <p class="text-[13px] leading-relaxed text-muted">La reseña mostrará el nombre, la foto y el correo del autor. Se mostrará en el sitio en la próxima actualización.</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="approveOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy" @click="approveOpen = false; save(true)">Aprobar y guardar</button>
      </template>
    </AdminDialog>

    <AdminDialog
      :open="resetOpen"
      title="Devolver a pendientes"
      size="sm"
      @close="resetOpen = false"
    >
      <p class="text-[13px] leading-relaxed text-muted">Tendrás que aprobarla de nuevo para publicarla.</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="resetOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="confirmReset">Guardar y devolver</button>
      </template>
    </AdminDialog>

    <AdminDialog
      :open="deleteOpen"
      title="Eliminar reseña"
      :description="selected ? authorOf(selected).name : ''"
      size="sm"
      :dismissible="!deleteBusy"
      @close="deleteOpen = false"
    >
      <p class="text-[13px] leading-relaxed text-muted">Se eliminará la reseña.<template v-if="wasApproved"> Seguirá visible hasta la próxima publicación.</template></p>
      <p v-if="deleteError" class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger" role="alert">{{ deleteError }}</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="deleteBusy" @click="deleteOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="deleteBusy" @click="confirmDelete">
          <UiIcon name="trash" :size="13" /> {{ deleteBusy ? 'Eliminando…' : 'Eliminar definitivamente' }}
        </button>
      </template>
    </AdminDialog>

      <AdminOrderDialog v-if="orderOpen" :open="orderOpen" collection="reviews" :rows="approvedRows" @close="orderOpen = false" @saved="orderOpen = false" />
    </template>
  </AdminMasterDetail>
</template>
