<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, reactive, ref, watch } from 'vue'
import { FwbInput, FwbSelect } from 'flowbite-vue'
import type { CollectionName } from '@/data/schemas/registry'
import { sectionDefinition } from '@/data/sections/definitions'
import type { AdminRecord } from '@/lib/admin/validation'
import {
  adminRecordHref,
  collectionConfigs,
  filtersFor,
  matchesFilters,
  recordStatusChips,
  recordSummary,
  type ModuleKey,
} from '@/components/admin/lib/collections'
import { asRecord, normalizeSearch } from '@/components/admin/lib/shared'
import { collectionHasOrder, sortRowsForOrder } from '@/components/admin/lib/order'
import { useAdminStore } from '@/components/admin/lib/store'
import { PENDING_PUBLISH_HINT, isRecordPendingPublish } from '@/components/admin/lib/publish'
import { isDesktopViewport, isMobileViewport } from '@/components/admin/lib/viewport'
import { describeAdminError } from '@/lib/admin/errors'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminLoading from './ui/AdminLoading.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import TechnologyPortrait from './TechnologyPortrait.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const AdminEditorShell = defineAsyncComponent({
  loader: () => import('./AdminEditorShell.vue'),
  loadingComponent: AdminLoading,
  delay: 0,
})
const AdminOrderDialog = defineAsyncComponent(() => import('./AdminOrderDialog.vue'))

const props = defineProps<{
  collection: CollectionName
  selectedId: string | null
  creating: boolean
  stackGroupId?: string | null
}>()

const emit = defineEmits<{
  select: [id: string | null, options?: { replace?: boolean }]
  create: []
  saved: [record: AdminRecord]
  removed: []
  cancelled: []
  dirty: [value: boolean]
  back: []
  navigate: [module: ModuleKey, id: string | null, creating: boolean, groupId?: string]
}>()

const store = useAdminStore()
const config = computed(() => collectionConfigs[props.collection])
const search = ref('')
const editorPane = ref<HTMLElement | null>(null)
const listPane = ref<HTMLElement | null>(null)
const editorDirty = ref(false)
const previewOpen = ref(false)
const orderOpen = ref(false)
const filterValues = reactive<Record<string, string>>({})
const filters = computed(() => filtersFor(props.collection))

watch(() => props.collection, () => {
  search.value = ''
  orderOpen.value = false
  previewOpen.value = false
  for (const key of Object.keys(filterValues)) delete filterValues[key]
  for (const filter of filters.value) filterValues[filter.key] = 'all'
  void nextTick(() => { if (listPane.value) listPane.value.scrollTop = 0 })
}, { immediate: true })

const rows = computed(() => {
  const list = [...store.records[props.collection]]
  list.sort((a, b) => {
    if (props.collection === 'siteSections') {
      const rank = (row: AdminRecord) => sectionDefinition(row.data.sectionId ?? row.data.slug)?.order ?? Infinity
      return rank(a) - rank(b)
    }
    const dataA = a.data as Record<string, unknown>
    const dataB = b.data as Record<string, unknown>
    const orderA = typeof dataA.order === 'number' ? dataA.order : Number.MAX_SAFE_INTEGER
    const orderB = typeof dataB.order === 'number' ? dataB.order : Number.MAX_SAFE_INTEGER
    if (orderA !== orderB) return orderA - orderB
    return recordSummary(props.collection, a).label.localeCompare(recordSummary(props.collection, b).label, 'es')
  })
  return list
})

const filtered = computed(() => {
  const query = normalizeSearch(search.value.trim())
  return rows.value.filter((row) => {
    const summary = recordSummary(props.collection, row)
    const groupSearch = props.collection === 'technologies' ? ` ${normalizeSearch(groupNameFor(row))}` : ''
    if (query && !`${summary.search}${groupSearch}`.includes(query)) return false
    return matchesFilters(props.collection, row.data as Record<string, unknown>, filterValues)
  })
})

const counts = computed(() => ({ total: rows.value.length, visible: filtered.value.length }))
const technologyCounts = computed(() => {
  const list = rows.value.map((row) => asRecord(row.data))
  return {
    stack: list.filter((data) => data.type === 'technology' && Boolean(data.stackGroupId)).length,
    ungrouped: list.filter((data) => data.type === 'technology' && !data.stackGroupId).length,
    concepts: list.filter((data) => data.type === 'concept').length,
  }
})
const orderRows = computed(() => sortRowsForOrder(props.collection, store.records[props.collection]))
const canOrder = computed(() =>
  !props.creating
  && props.collection !== 'reviews'
  && collectionHasOrder(props.collection)
  && orderRows.value.length > 0)
const summaries = computed(() => new Map(rows.value.map((row) => [
  row.id,
  recordSummary(props.collection, row, (id) => store.stackGroupsById.value.has(id) ? store.stackGroupName(id) : 'no disponible'),
])))
const summary = (row: AdminRecord) => summaries.value.get(row.id)!
const publishMarkerStatus = computed(() => store.publishStatusError.value ? null : store.publishStatus.value)
function isPending(row: AdminRecord): boolean {
  return isRecordPendingPublish(row, publishMarkerStatus.value)
}
function sectionSeal(row: AdminRecord): string {
  return sectionDefinition(asRecord(row.data).sectionId ?? asRecord(row.data).slug)?.seal ?? ''
}
const selectedIndex = computed(() => filtered.value.findIndex((row) => row.id === props.selectedId))
const previousId = computed(() => selectedIndex.value > 0 ? filtered.value[selectedIndex.value - 1]?.id ?? null : null)
const nextId = computed(() => selectedIndex.value >= 0 && selectedIndex.value < filtered.value.length - 1 ? filtered.value[selectedIndex.value + 1]?.id ?? null : null)
const technologySections = computed(() => {
  if (props.collection !== 'technologies') return []
  const groups = [...store.records.stackGroups]
    .sort((a, b) => (Number(asRecord(a.data).order ?? 0) - Number(asRecord(b.data).order ?? 0)))
    .map((group) => ({
      key: group.id,
      label: store.stackGroupName(group.id),
      rows: filtered.value.filter((row) => asRecord(row.data).type !== 'concept' && asRecord(row.data).stackGroupId === group.id),
    }))
  const ungrouped = filtered.value.filter((row) => asRecord(row.data).type !== 'concept' && !asRecord(row.data).stackGroupId)
  const concepts = filtered.value.filter((row) => asRecord(row.data).type === 'concept')
  return [
    ...groups,
    ...(ungrouped.length ? [{ key: 'ungrouped', label: 'Sin grupo', rows: ungrouped }] : []),
    ...(concepts.length ? [{ key: 'concepts', label: 'Conceptos', rows: concepts }] : []),
  ].filter((section) => section.rows.length)
})
function groupNameFor(row: AdminRecord): string {
  const id = String(asRecord(row.data).stackGroupId ?? '')
  return id && store.stackGroupsById.value.has(id) ? store.stackGroupName(id) : ''
}
const loading = computed(() => store.states[props.collection].status === 'loading' && !rows.value.length)
const loadError = computed(() => store.states[props.collection].error)
const hasActiveFilters = computed(() => search.value.trim() !== '' || Object.values(filterValues).some((value) => value && value !== 'all'))
watch([() => props.selectedId, () => props.creating, () => props.collection], () => {
  previewOpen.value = false
  void nextTick(() => { if (editorPane.value) editorPane.value.scrollTop = 0 })
})

const emptyTitle = computed(() => {
  if (hasActiveFilters.value) return 'Ningún registro coincide'
  if (config.value.canCreate) return `Todavía no hay ${config.value.label.toLowerCase()}`
  if (props.collection === 'siteSettings') return 'Ajustes sin inicializar'
  return 'Secciones sin inicializar'
})
const emptyDescription = computed(() => {
  if (hasActiveFilters.value) return 'Ajusta la búsqueda o limpia los filtros.'
  return ''
})

const selectedRecord = computed(() => props.selectedId ? rows.value.find((row) => row.id === props.selectedId) ?? null : null)
const editorOpen = computed(() => props.creating || Boolean(selectedRecord.value))
const showDetail = computed(() => editorOpen.value || Boolean(props.selectedId && loading.value))

watch(editorOpen, (open) => {
  if (!open || typeof window === 'undefined') return
  if (!isMobileViewport()) return
  void nextTick(() => document.querySelector<HTMLElement>('[data-editor-title]')?.focus())
})

watch(
  () => [props.collection, props.selectedId, props.creating, store.states.siteSettings.status, store.records.siteSettings.length] as const,
  () => {
    if (props.collection !== 'siteSettings' || props.selectedId || props.creating) return
    const settings = store.records.siteSettings[0]
    if (settings) emit('select', settings.id)
  },
  { immediate: true, flush: 'post' },
)
const missingRecord = computed(() => Boolean(props.selectedId) && !props.creating && !selectedRecord.value && store.states[props.collection].status === 'ready')

// On desktop the editor pane stays occupied: select the first visible record
// instead of leaving half the workspace empty. Mobile keeps the list first.
watch(
  () => [
    props.collection,
    props.selectedId,
    props.creating,
    store.states[props.collection].status,
    filtered.value.map((row) => row.id).join('|'),
  ] as const,
  () => {
    if (props.collection === 'siteSettings' || props.selectedId || props.creating) return
    if (store.states[props.collection].status !== 'ready') return
    if (!isDesktopViewport()) return
    const first = filtered.value[0]
    if (first) emit('select', first.id, { replace: true })
  },
  { immediate: true, flush: 'post' },
)

function clearFilters() {
  search.value = ''
  for (const filter of filters.value) filterValues[filter.key] = 'all'
}

function openRecord(event: MouseEvent, id: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('select', id)
}

function onDirty(value: boolean) {
  editorDirty.value = value
  emit('dirty', value)
}

function openOrder() {
  if (!canOrder.value || editorDirty.value) return
  orderOpen.value = true
}

function retry() {
  void store.loadCollection(props.collection, true)
}

function navigateToModule(module: ModuleKey, id: string | null, creating = false, groupId?: string) {
  emit('navigate', module, id, creating, groupId)
}
</script>

<template>
  <div class="admin-collection flex min-h-0 flex-1" :class="{ 'admin-collection--preview': previewOpen, 'admin-collection--detail': showDetail }">
    <h1 v-if="showDetail" :class="previewOpen ? 'sr-only' : 'sr-only lg:hidden'">{{ config.label }}</h1>
    <section
      class="flex min-h-0 w-full shrink-0 flex-col border-line bg-section lg:w-[20rem] lg:border-r xl:w-[24rem] 2xl:w-[26rem]"
      :class="showDetail ? 'hidden lg:flex' : 'flex'"
      aria-label="Lista de registros"
    >
      <header class="border-b border-line px-4 py-3">
        <div class="flex items-center justify-between gap-3">
          <h1 class="min-w-0 font-display text-[19px] font-semibold tracking-[-0.02em] text-ink">{{ config.label }}</h1>
          <button v-if="config.canCreate" type="button" class="admin-btn admin-btn--primary admin-btn--sm shrink-0" @click="emit('create')">
            <UiIcon name="plus" :size="13" /> Nuevo
          </button>
        </div>
        <p v-if="config.description" class="mt-1.5 text-[12px] leading-relaxed text-muted">{{ config.description }}</p>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{{ counts.visible }} / {{ counts.total }} registros</span>
          <span class="sr-only" role="status">{{ counts.visible }} de {{ counts.total }} registros visibles.</span>
          <div class="flex items-center gap-3">
            <button
              v-if="canOrder"
              type="button"
              class="admin-btn admin-btn--ghost admin-btn--sm disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="editorDirty"
              title="Cambiar el orden de publicación."
              :aria-describedby="editorDirty ? 'admin-order-guard-hint' : undefined"
              @click="openOrder"
            >
              <UiIcon name="grip-vertical" :size="13" /> Cambiar orden
            </button>
            <button v-if="hasActiveFilters && filtered.length" type="button" class="text-[12px] text-soft underline underline-offset-2" @click="clearFilters">Limpiar filtros</button>
          </div>
        </div>
        <p v-if="editorDirty && canOrder" id="admin-order-guard-hint" class="mt-2 text-[12px] text-muted">Guarda o descarta los cambios antes de reordenar.</p>
        <p v-if="collection === 'technologies' && counts.total" class="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-muted">
          <span>{{ technologyCounts.stack }} en stack</span>
          <span>{{ technologyCounts.ungrouped }} sin grupo</span>
          <span>{{ technologyCounts.concepts }} conceptos</span>
        </p>
      </header>

      <div class="space-y-2 border-b border-line px-4 py-2.5">
        <FwbInput v-model="search" type="search" aria-label="Buscar registros" :placeholder="config.searchHint" class="admin-flowbite-input w-full">
          <template #prefix><UiIcon name="search" :size="14" class="text-muted" /></template>
        </FwbInput>
        <div v-if="filters.length" class="flex flex-wrap gap-1.5">
          <label v-for="filter in filters" :key="filter.key" class="min-w-0 flex-1">
            <span class="mb-1 block font-mono text-[11px] uppercase tracking-[0.1em] text-muted">{{ filter.label }}</span>
            <FwbSelect
              v-model="filterValues[filter.key]"
              :options="filter.options.map(({ value, label }) => ({ value, name: label }))"
              :aria-label="filter.label"
              class="admin-flowbite-select w-full"
            >
              <template #chevron><UiIcon name="chevron-down" :size="14" /></template>
            </FwbSelect>
          </label>
        </div>
      </div>

      <div ref="listPane" class="admin-scroll min-h-0 flex-1 overflow-y-auto">
        <AdminLoading v-if="loading" :label="`Cargando ${config.label.toLowerCase()}…`" />
        <div v-else-if="loadError" class="p-4">
          <p class="text-[12px] leading-relaxed text-danger" role="alert">{{ describeAdminError(new Error(loadError), 'No se pudo cargar la colección.') }}</p>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm mt-2" @click="retry"><UiIcon name="refresh-cw" :size="12" /> Reintentar</button>
        </div>
        <template v-else-if="filtered.length">
          <div v-if="collection === 'technologies'" class="divide-y divide-line">
            <section v-for="group in technologySections" :key="group.key" :aria-label="`Grupo ${group.label}`">
              <header class="flex items-center justify-between gap-2 bg-panel/15 px-4 py-2">
                <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">{{ group.label }}</p>
                <span class="font-mono text-[11px] text-muted">{{ group.rows.length }}</span>
              </header>
              <ul class="divide-y divide-line">
                <li v-for="row in group.rows" :key="row.id">
                  <a
                    :href="adminRecordHref(collection, row.id)"
                    class="admin-row block w-full px-4 py-3 text-left"
                    :data-active="selectedId === row.id && !creating ? 'true' : undefined"
                    :aria-current="selectedId === row.id && !creating ? 'true' : undefined"
                    @click="openRecord($event, row.id)"
                  >
                    <TechnologyPortrait :data="row.data" :group-name="groupNameFor(row)" compact />
                    <span v-if="isPending(row)" class="mt-1.5 inline-block border border-soft/40 bg-soft/[0.05] px-1 py-0.5 font-mono text-[11px] uppercase tracking-[0.05em] text-soft" :title="PENDING_PUBLISH_HINT">Sin publicar</span>
                    <span v-if="summary(row).status.tone === 'danger'" class="mt-1.5 inline-block"><AdminStatusBadge :label="summary(row).status.label" :tone="summary(row).status.tone" /></span>
                  </a>
                </li>
              </ul>
            </section>
          </div>
          <ul v-else class="divide-y divide-line">
            <li v-for="row in filtered" :key="row.id">
              <a
                :href="adminRecordHref(collection, row.id)"
                class="admin-row block w-full px-4 py-3 text-left"
                :data-active="selectedId === row.id && !creating ? 'true' : undefined"
                :aria-current="selectedId === row.id && !creating ? 'true' : undefined"
                @click="openRecord($event, row.id)"
              >
                <template v-if="collection === 'siteSections'">
                  <span class="flex items-start gap-3">
                    <span
                      class="admin-chapter-seal"
                      :class="{ 'admin-chapter-seal--stacked': Array.from(sectionSeal(row)).length > 1 }"
                      aria-hidden="true"
                    >{{ sectionSeal(row) }}</span>
                    <span class="min-w-0 flex-1">
                      <span class="flex items-start justify-between gap-2">
                        <span class="block truncate font-display text-[14px] font-semibold leading-snug text-ink">{{ summary(row).label }}</span>
                        <AdminStatusBadge v-if="summary(row).status.label !== 'Fija'" :label="summary(row).status.label" :tone="summary(row).status.tone" />
                      </span>
                      <span v-if="summary(row).secondary" class="mt-0.5 block truncate text-[12px] text-muted">{{ summary(row).secondary }}</span>
                      <span class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span class="font-mono text-[11px] uppercase tracking-[0.06em] text-muted">{{ summary(row).meta }}</span>
                        <span v-if="isPending(row)" class="border border-soft/40 bg-soft/[0.05] px-1 py-0.5 font-mono text-[11px] uppercase tracking-[0.05em] text-soft" :title="PENDING_PUBLISH_HINT">Sin publicar</span>
                      </span>
                    </span>
                  </span>
                </template>
                <template v-else>
                  <span class="flex items-start justify-between gap-2">
                    <span class="min-w-0 flex-1">
                      <span class="block truncate text-[13px] font-semibold leading-snug text-ink">{{ summary(row).label }}</span>
                      <span v-if="summary(row).secondary" class="mt-0.5 block truncate text-[12px] text-muted">{{ summary(row).secondary }}</span>
                    </span>
                    <AdminStatusBadge :label="summary(row).status.label" :tone="summary(row).status.tone" />
                  </span>
                  <span class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span class="font-mono text-[11px] uppercase tracking-[0.06em] text-muted">{{ summary(row).meta }}</span>
                    <span v-for="chip in recordStatusChips(collection, row)" :key="chip" class="border border-line px-1 py-0.5 font-mono text-[11px] uppercase tracking-[0.05em] text-muted">{{ chip }}</span>
                    <span v-if="isPending(row)" class="border border-soft/40 bg-soft/[0.05] px-1 py-0.5 font-mono text-[11px] uppercase tracking-[0.05em] text-soft" :title="PENDING_PUBLISH_HINT">Sin publicar</span>
                  </span>
                </template>
              </a>
            </li>
          </ul>
        </template>
        <div v-else class="p-3">
          <AdminEmptyState
            :icon="hasActiveFilters ? 'search' : config.icon"
            :title="emptyTitle"
            :description="emptyDescription"
            compact
          >
            <button v-if="hasActiveFilters" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="clearFilters">Limpiar filtros</button>
          </AdminEmptyState>
        </div>
      </div>
    </section>

    <section ref="editorPane" class="admin-scroll min-w-0 flex-1 overflow-y-auto" :class="showDetail ? 'block' : 'hidden lg:block'" aria-label="Editor">
      <AdminEditorShell
        v-if="editorOpen && (creating || selectedRecord)"
        :key="`${collection}:${creating ? `new:${stackGroupId ?? ''}` : selectedRecord?.id}:${creating}`"
        :collection="collection"
        :record="selectedRecord"
        :creating="creating"
        :stack-group-id="stackGroupId"
        :previous-id="previousId"
        :next-id="nextId"
        class="min-h-[calc(100dvh-3.25rem)]"
        @open-record="emit('select', $event)"
        @saved="emit('saved', $event)"
        @removed="emit('removed')"
        @cancelled="emit('cancelled')"
        @dirty="onDirty"
        @preview="previewOpen = $event"
        @back="emit('back')"
        @navigate="navigateToModule"
      />
      <AdminLoading v-else-if="loading && selectedId" :label="`Cargando ${config.singular.toLowerCase()}…`" />
      <div v-else-if="missingRecord" class="p-6">
        <AdminEmptyState icon="circle-exclamation-point" title="Registro no encontrado">
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="emit('select', null)">Volver a la lista</button>
        </AdminEmptyState>
      </div>
      <div v-else class="flex min-h-[calc(100dvh-3.25rem)] items-center justify-center p-6">
        <AdminEmptyState
          :icon="config.icon"
          title="Sin registros para mostrar"
          :description="config.canCreate ? 'Crea el primer registro con el botón Nuevo.' : 'Selecciona un registro de la lista.'"
        />
      </div>
    </section>

    <AdminOrderDialog
      v-if="orderOpen"
      :open="orderOpen"
      :collection="collection"
      :rows="orderRows"
      @close="orderOpen = false"
      @saved="orderOpen = false"
    />
  </div>
</template>
