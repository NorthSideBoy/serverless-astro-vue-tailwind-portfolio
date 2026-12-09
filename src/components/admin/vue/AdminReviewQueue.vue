<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, onBeforeUnmount, reactive, ref, watch } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { adminRecordHref } from '@/components/admin/lib/collections'
import { useMediaPending } from '@/components/admin/lib/mediaPending'
import { asRecord, asString, asStringArray } from '@/components/admin/lib/shared'
import { formatDate, formatDateTime } from '@/components/admin/lib/format'
import { errorFor as fieldError, fieldErrors, issueSummary, issuesFor, type FieldErrors } from '@/components/admin/lib/validation'
import { focusFirstInvalid } from '@/components/admin/lib/focus'
import { nextReviewOrder, reviewDraft, reviewTimestampMillis, sortReviewsForPublication } from '@/components/admin/lib/reviews'
import { describeAdminError } from '@/lib/admin/errors'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminSkeleton from './ui/AdminSkeleton.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import AdminDialog from './ui/AdminDialog.vue'
import AdminField from './fields/AdminField.vue'
import AdminRelationPicker from './fields/AdminRelationPicker.vue'
import AdminMediaField from './fields/AdminMediaField.vue'
import { checkMediaIssues } from '@/lib/admin/media'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import type { AdminRecord } from '@/lib/admin/validation'

const AdminPreviewPane = defineAsyncComponent(() => import('./AdminPreviewPane.vue'))
const AdminOrderDialog = defineAsyncComponent(() => import('./AdminOrderDialog.vue'))

const props = defineProps<{ selectedId: string | null }>()
const emit = defineEmits<{
  select: [id: string | null]
  back: []
  dirty: [value: boolean]
}>()
const store = useAdminStore()
const mediaPending = useMediaPending()

const filter = ref<'pending' | 'approved' | 'all'>('pending')
const detailPane = ref<HTMLElement | null>(null)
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

const draft = reactive<{ quote: string; experienceIds: string[]; projectSlugs: string[]; photo: string | null }>({
  quote: '',
  experienceIds: [],
  projectSlugs: [],
  photo: null,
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

const rows = computed(() => {
  if (filter.value === 'pending') return pendingRows.value
  if (filter.value === 'approved') return approvedRows.value
  return allRows.value
})

const pendingCount = computed(() => pendingRows.value.length)
const approvedCount = computed(() => approvedRows.value.length)
const selected = computed(() => store.records.reviews.find((row) => row.id === props.selectedId) ?? null)
const loading = computed(() => store.states.reviews.status === 'loading' && !store.records.reviews.length)
const loadError = computed(() => store.states.reviews.error)
const emptyDescription = computed(() => {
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
    ? { ...asRecord(selectedData.value.author), ...(draft.photo ? { photo: draft.photo } : { photo: undefined }) }
    : selectedData.value.author,
  quote: draft.quote.trim(),
  experienceIds: [...draft.experienceIds],
  projectSlugs: [...draft.projectSlugs],
  approved: wasApproved.value,
}))

const validationIssues = computed(() => selected.value ? issuesFor('reviews', previewData.value) : [])
const editableIssues = computed(() => validationIssues.value.filter((issue) => {
  const first = String(issue.path[0] ?? '')
  return first === 'quote' || first === 'experienceIds' || first === 'projectSlugs'
    || (editorial.value && issue.path.join('.') === 'author.photo')
}))
const otherIssues = computed(() => validationIssues.value.filter((issue) => !editableIssues.value.includes(issue)))
const errorMap = computed<FieldErrors>(() => fieldErrors(validationIssues.value))

function errorFor(path: string): string {
  return showErrors.value ? fieldError(errorMap.value, path) : ''
}

function draftState() {
  return {
    quote: draft.quote,
    experienceIds: draft.experienceIds,
    projectSlugs: draft.projectSlugs,
    ...(editorial.value ? { photo: draft.photo } : {}),
  }
}

function resetDraft(row: AdminRecord | null) {
  const next = row ? reviewDraft(row) : { quote: '', experienceIds: [], projectSlugs: [] }
  draft.quote = next.quote
  draft.experienceIds = [...next.experienceIds]
  draft.projectSlugs = [...next.projectSlugs]
  draft.photo = row && asRecord(row.data).source === 'editorial'
    ? asString(asRecord(asRecord(row.data).author).photo) || null : null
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
  void nextTick(() => { if (detailPane.value) detailPane.value.scrollTop = 0 })
  if (!row || typeof window === 'undefined') return
  if (!window.matchMedia('(max-width: 1023px)').matches) return
  void nextTick(() => document.querySelector<HTMLElement>('[data-review-title]')?.focus())
}, { immediate: true })

watch(filter, () => {
  filterInitialized = true
  if (selected.value && !rows.value.some((row) => row.id === selected.value!.id)) emit('select', null)
})

watch(pendingChanges, (value) => emit('dirty', value), { immediate: true })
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
    focusFirstInvalid()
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
      quote: draft.quote.trim(),
      experienceIds: [...draft.experienceIds],
      projectSlugs: [...draft.projectSlugs],
      approved: targetApproved,
      ...(editorial.value ? { photo: draft.photo } : {}),
      ...(order === undefined ? {} : { order }),
    }, row.data)
    const next = reviewDraft(saved)
    draft.quote = next.quote
    draft.experienceIds = [...next.experienceIds]
    draft.projectSlugs = [...next.projectSlugs]
    draft.photo = editorial.value ? asString(asRecord(asRecord(saved.data).author).photo) || null : null
    baseline.value = JSON.stringify(draftState())
    showErrors.value = false
    savedMessage.value = targetApproved && !approvedBefore
      ? 'Reseña aprobada. Se publicará al reconstruir el sitio.'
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

function toIds(value: string[] | string | null): string[] {
  if (Array.isArray(value)) return value
  return value ? [value] : []
}
</script>

<template>
  <div class="flex min-h-0 flex-1">
    <section class="flex min-h-0 w-full shrink-0 flex-col border-line bg-section lg:w-[20rem] lg:border-r xl:w-[22rem] 2xl:w-[24rem]" :class="selected ? 'hidden lg:flex' : 'flex'" aria-label="Cola de reseñas">
      <header class="border-b border-line px-4 py-3.5">
        <p class="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted"><UiIcon name="star" :size="13" class="text-soft" /> Reseñas</p>
        <h2 class="mt-1 font-display text-[19px] font-semibold tracking-[-0.02em] text-ink">Moderación</h2>
        <div class="mt-3 flex flex-wrap items-center gap-1.5">
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'pending' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'pending'" @click="filter = 'pending'">Pendientes {{ pendingCount }}</button>
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'approved' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'approved'" @click="filter = 'approved'">Aprobadas {{ approvedCount }}</button>
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'all' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'all'" @click="filter = 'all'">Todas</button>
        </div>
        <p class="sr-only" role="status">{{ rows.length }} {{ rows.length === 1 ? 'reseña visible' : 'reseñas visibles' }}.</p>
        <button
          v-if="approvedCount > 0"
          type="button"
          class="admin-btn admin-btn--quiet admin-btn--sm mt-2 w-full justify-start disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="busy || pendingChanges"
          :title="pendingChanges ? 'Guarda o descarta los cambios de esta reseña antes de reordenar.' : 'Cambiar el orden de las reseñas aprobadas.'"
          @click="orderOpen = true"
        >
          <UiIcon name="grip-vertical" :size="13" /> Ordenar aprobadas
        </button>
        <p v-if="pendingChanges" class="mt-1 text-[12px] leading-relaxed text-muted">Guarda o descarta los cambios de esta reseña para cambiar el orden.</p>
      </header>

      <div class="admin-scroll min-h-0 flex-1 overflow-y-auto">
        <div v-if="loading" class="p-3">
          <p class="sr-only" role="status">Cargando reseñas…</p>
          <AdminSkeleton :rows="5" compact />
        </div>
        <div v-else-if="loadError" class="p-4">
          <p class="text-[12px] text-danger" role="alert">{{ describeAdminError(new Error(loadError), 'No se pudieron cargar las reseñas.') }}</p>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm mt-2" @click="retry">Reintentar</button>
        </div>
        <ul v-else-if="rows.length" class="divide-y divide-line">
          <li v-for="row in rows" :key="row.id">
            <a :href="adminRecordHref('reviews', row.id)" class="admin-row block w-full px-3.5 py-3 text-left" :data-active="selectedId === row.id ? 'true' : undefined" :aria-current="selectedId === row.id ? 'true' : undefined" @click="openReview($event, row.id)">
              <span class="flex items-start justify-between gap-2">
                <span class="min-w-0">
                  <span class="block truncate text-[13px] font-semibold text-ink">{{ authorOf(row).name }}</span>
                  <span class="mt-0.5 block truncate text-[12px] text-muted">{{ asString(asRecord(row.data).quote) }}</span>
                </span>
                <AdminStatusBadge :label="asRecord(row.data).approved === true ? 'Aprobada' : 'Pendiente'" :tone="asRecord(row.data).approved === true ? 'live' : 'pending'" />
              </span>
              <span class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 font-mono text-[10px] uppercase tracking-[0.06em] text-muted">
                <span>{{ formatDate(asRecord(row.data).createdAt) }}</span>
                <span>{{ asRecord(row.data).locale === 'en' ? 'EN' : 'ES' }}</span>
                <span v-if="asRecord(row.data).source === 'editorial'">Editorial</span>
              </span>
            </a>
          </li>
        </ul>
        <div v-else class="p-3">
          <AdminEmptyState
            :icon="filter === 'pending' ? 'check-check' : 'star'"
            :title="filter === 'pending' ? 'No hay reseñas pendientes' : filter === 'approved' ? 'No hay reseñas aprobadas' : 'No hay reseñas'"
            :description="emptyDescription"
            compact
          />
        </div>
      </div>
    </section>

    <section ref="detailPane" class="admin-scroll min-w-0 flex-1 overflow-y-auto" :class="selected ? 'block' : 'hidden lg:block'" aria-label="Detalle de la reseña">
      <div v-if="selected" class="flex min-h-full flex-col">
        <header class="sticky top-0 z-10 flex flex-wrap items-start justify-between gap-3 border-b border-line bg-page/95 px-4 py-3 backdrop-blur md:px-6">
          <div class="flex min-w-0 items-start gap-2">
            <button type="button" class="admin-icon-btn admin-desktop-hide mt-0.5" aria-label="Volver a la lista" @click="emit('back')"><UiIcon name="arrow-left" :size="16" /></button>
            <div class="min-w-0">
              <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Reseña</p>
              <h2 data-review-title tabindex="-1" class="mt-1 truncate font-display text-[20px] font-semibold tracking-[-0.02em] text-ink outline-none">{{ authorOf(selected).name }}</h2>
              <div class="mt-1 flex flex-wrap items-center gap-2">
                <AdminStatusBadge :label="wasApproved ? 'Aprobada' : 'Pendiente'" :tone="wasApproved ? 'live' : 'pending'" />
                <span class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ localeLabel(selected) }} · {{ formatDateTime(asRecord(selected.data).createdAt) }}</span>
              </div>
            </div>
          </div>
          <div class="flex flex-wrap items-center gap-2">
            <button v-if="wasApproved" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" @click="save(false)">Devolver a pendientes</button>
            <button v-else type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy" @click="approveOpen = true"><UiIcon name="check" :size="13" /> Aprobar reseña</button>
            <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="busy" aria-label="Eliminar reseña" @click="requestDelete"><UiIcon name="trash" :size="13" /> Eliminar</button>
          </div>
        </header>

        <div class="grid min-h-0 flex-1 2xl:grid-cols-[minmax(0,1fr)_minmax(24rem,0.78fr)]">
          <div class="min-w-0 px-4 py-4 md:px-6">
            <p v-if="errorMessage" class="mb-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger outline-none" role="alert" tabindex="-1" data-validation-summary>{{ errorMessage }}</p>
            <p v-if="savedMessage && !contentDirty" class="mb-3 flex items-center gap-2 border border-status/40 bg-status/[0.04] px-3 py-2 text-[12px] text-[color:var(--admin-status-ink)]" role="status"><UiIcon name="circle-check" :size="13" /> {{ savedMessage }}</p>
            <p v-if="wasApproved && contentDirty" class="mb-3 border border-soft/35 bg-soft/[0.04] px-3 py-2 text-[12px] leading-relaxed text-muted" role="status">
              Guardar los cambios devolverá la reseña a pendientes.
            </p>

            <div class="grid gap-3">
              <section class="border border-line bg-panel/10 p-4">
                <h2 class="admin-section-label">Autor · solo lectura</h2>
                <div class="mt-2 grid gap-1.5 text-[12.5px]">
                  <p class="font-semibold text-ink">{{ authorOf(selected).name }}</p>
                  <a v-if="authorOf(selected).email" :href="`mailto:${authorOf(selected).email}`" class="break-all text-soft underline decoration-soft/40 underline-offset-4">{{ authorOf(selected).email }}</a>
                  <p class="text-muted">{{ authorOf(selected).roles.join(' · ') || 'Sin roles' }} · {{ authorOf(selected).provider || 'Google' }}</p>
                </div>
                <div v-if="editorial" class="mt-3 border-t border-line pt-3">
                  <AdminMediaField
                    :key="selected.id"
                    label="Foto editorial"
                    scope="reviews"
                    optional
                    :model-value="draft.photo ?? ''"
                    hint="Solo la foto editorial es editable. La identidad y las fotos de Google permanecen intactas."
                    :error="errorFor('author.photo')"
                    @update:model-value="draft.photo = String($event) || null"
                  />
                </div>
              </section>

              <section class="border border-line bg-panel/10 p-4">
                <h2 class="admin-section-label">Testimonio</h2>
                <div class="mt-3">
                  <AdminField label="Texto" required :error="errorFor('quote')" :hint="`${draft.quote.trim().length}/400 caracteres. Mínimo 40.`">
                    <textarea
                      v-model="draft.quote"
                      rows="6"
                      maxlength="400"
                      class="admin-control w-full text-[14px] leading-relaxed"
                      :class="errorFor('quote') ? 'admin-control--invalid' : ''"
                      :aria-invalid="Boolean(errorFor('quote'))"
                    />
                  </AdminField>
                </div>
                <p class="mt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">Ancla pública: {{ asString(selectedData.anchorId) }} · Origen: {{ sourceLabel(selected) }}</p>
              </section>

              <section class="border border-line bg-panel/10 p-4">
                <h2 class="admin-section-label">Relaciones</h2>
                <p class="mt-1 text-[12px] leading-relaxed text-muted">Hasta tres registros en total. Se muestran en la tarjeta pública.</p>
                <div class="mt-3 grid gap-3 lg:grid-cols-2">
                  <AdminRelationPicker
                    label="Experiencias"
                    collection="experience"
                    :model-value="draft.experienceIds"
                    :max="Math.max(0, 3 - draft.projectSlugs.length)"
                    :error="errorFor('experienceIds')"
                    optional
                    @update:model-value="draft.experienceIds = toIds($event)"
                  />
                  <AdminRelationPicker
                    label="Proyectos"
                    collection="projects"
                    :model-value="draft.projectSlugs"
                    :max="Math.max(0, 3 - draft.experienceIds.length)"
                    :error="errorFor('projectSlugs')"
                    optional
                    @update:model-value="draft.projectSlugs = toIds($event)"
                  />
                </div>
              </section>

              <section class="border border-line bg-panel/10 p-4">
                <h2 class="admin-section-label">Publicación</h2>
                <div v-if="wasApproved" class="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p class="text-[12.5px] text-muted">Posición {{ approvedPosition }} de {{ approvedCount }} en la lista pública.</p>
                  <button v-if="approvedCount > 0" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" @click="orderOpen = true"><UiIcon name="grip-vertical" :size="13" /> Cambiar orden</button>
                </div>
                <p v-else class="mt-2 text-[12.5px] leading-relaxed text-muted">Se publica después de aprobarla y reconstruir el sitio.</p>
              </section>

              <p v-if="otherIssues.length" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] leading-relaxed text-danger" role="alert">
                {{ issueSummary(otherIssues) }}
                <span class="mt-1 block font-mono text-[10px] uppercase tracking-[0.06em] text-danger/80">Estos datos no se editan aquí.</span>
              </p>

              <div class="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
                <span class="flex items-center gap-2 text-[12px] text-muted">
                  <span v-if="contentDirty" class="h-1.5 w-1.5 rounded-full bg-soft" aria-hidden="true" />
                   {{ pendingChanges ? 'Cambios sin guardar' : 'Sin cambios' }}
                </span>
                 <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy || !pendingChanges" @click="requestSave">
                  <UiIcon name="save" :size="13" /> {{ busy ? 'Guardando…' : 'Guardar cambios' }}
                </button>
              </div>
            </div>
          </div>

          <AdminPreviewPane collection="reviews" :data="previewData" :id="selected.id" :closable="false" class="border-t border-line 2xl:border-l 2xl:border-t-0" />
        </div>
      </div>
      <div v-else class="flex min-h-[calc(100dvh-3.6rem)] items-center justify-center p-6">
        <AdminEmptyState icon="star" title="Selecciona una reseña" description="Pendientes primero. Abre una para moderarla o corregir su testimonio.">
          <button v-if="approvedCount > 0" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="orderOpen = true"><UiIcon name="grip-vertical" :size="12" /> Ordenar aprobadas</button>
        </AdminEmptyState>
      </div>
    </section>

    <AdminDialog
      :open="approveOpen"
      title="Aprobar y publicar reseña"
      description="La reseña aparecerá en la próxima compilación del sitio."
      size="sm"
      @close="approveOpen = false"
    >
      <p class="text-[13px] leading-relaxed text-muted">Se publicarán el nombre, el correo y la foto de perfil del autor. El correo quedará visible en la tarjeta pública como enlace de contacto.</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="approveOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy" @click="approveOpen = false; save(true)">Aprobar y publicar</button>
      </template>
    </AdminDialog>

    <AdminDialog
      :open="resetOpen"
      title="Devolver a pendientes"
      description="La reseña cambiará y volverá a la cola de moderación."
      size="sm"
      @close="resetOpen = false"
    >
      <p class="text-[13px] leading-relaxed text-muted">Si guardas estos cambios, la reseña dejará de estar aprobada. Para publicarla de nuevo tendrás que aprobarla y reconstruir el sitio.</p>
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
      <p class="text-[13px] leading-relaxed text-muted">Se eliminará la reseña y sus datos de Firestore. Si estaba aprobada, el sitio público mantiene la versión anterior hasta la próxima compilación. Las copias de seguridad anteriores pueden conservarla.</p>
      <p v-if="deleteError" class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger" role="alert">{{ deleteError }}</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="deleteBusy" @click="deleteOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="deleteBusy" @click="confirmDelete">
          <UiIcon name="trash" :size="13" /> {{ deleteBusy ? 'Eliminando…' : 'Eliminar definitivamente' }}
        </button>
      </template>
    </AdminDialog>

    <AdminOrderDialog v-if="orderOpen" :open="orderOpen" collection="reviews" :rows="approvedRows" @close="orderOpen = false" @saved="orderOpen = false" />
  </div>
</template>
