<script setup lang="ts">
import { computed, defineAsyncComponent, nextTick, reactive, ref, watch } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { AdminRecord } from '@/lib/admin/validation'
import {
  adminRecordHref,
  collectionConfigs,
  filtersFor,
  matchesFilters,
  recordStatusChips,
  recordSummary,
  siteSectionLabels,
} from '@/components/admin/lib/collections'
import { normalizeSearch } from '@/components/admin/lib/shared'
import { collectionHasOrder, sortRowsForOrder } from '@/components/admin/lib/order'
import { useAdminStore } from '@/components/admin/lib/store'
import { describeAdminError } from '@/lib/admin/errors'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminSkeleton from './ui/AdminSkeleton.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const AdminEditorShell = defineAsyncComponent(() => import('./AdminEditorShell.vue'))
const AdminOrderDialog = defineAsyncComponent(() => import('./AdminOrderDialog.vue'))

const props = defineProps<{
  collection: CollectionName
  selectedId: string | null
  creating: boolean
}>()

const emit = defineEmits<{
  select: [id: string | null]
  create: []
  saved: [record: AdminRecord]
  removed: []
  cancelled: []
  dirty: [value: boolean]
  back: []
}>()

const store = useAdminStore()
const config = computed(() => collectionConfigs[props.collection])
const search = ref('')
const editorPane = ref<HTMLElement | null>(null)
const listPane = ref<HTMLElement | null>(null)
const editorDirty = ref(false)
const orderOpen = ref(false)
const filterValues = reactive<Record<string, string>>({})
const filters = computed(() => filtersFor(props.collection))

watch(() => props.collection, () => {
  search.value = ''
  orderOpen.value = false
  for (const key of Object.keys(filterValues)) delete filterValues[key]
  for (const filter of filters.value) filterValues[filter.key] = 'all'
  void nextTick(() => { if (listPane.value) listPane.value.scrollTop = 0 })
}, { immediate: true })

const rows = computed(() => {
  const list = [...store.records[props.collection]]
  list.sort((a, b) => {
    if (props.collection === 'siteSections') {
      const order = Object.keys(siteSectionLabels)
      return order.indexOf(String(a.id)) - order.indexOf(String(b.id))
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
    if (query && !summary.search.includes(query)) return false
    return matchesFilters(props.collection, row.data as Record<string, unknown>, filterValues)
  })
})

const counts = computed(() => ({ total: rows.value.length, visible: filtered.value.length }))
const orderRows = computed(() => sortRowsForOrder(props.collection, store.records[props.collection]))
const canOrder = computed(() =>
  !props.creating
  && props.collection !== 'reviews'
  && collectionHasOrder(props.collection)
  && orderRows.value.length > 0)
const summaries = computed(() => new Map(rows.value.map((row) => [row.id, recordSummary(props.collection, row)])))
const summary = (row: AdminRecord) => summaries.value.get(row.id)!
const loading = computed(() => store.states[props.collection].status === 'loading' && !rows.value.length)
const loadError = computed(() => store.states[props.collection].error)
const hasActiveFilters = computed(() => search.value.trim() !== '' || Object.values(filterValues).some((value) => value && value !== 'all'))
watch([() => props.selectedId, () => props.creating, () => props.collection], () => {
  void nextTick(() => { if (editorPane.value) editorPane.value.scrollTop = 0 })
})

const emptyTitle = computed(() => {
  if (hasActiveFilters.value) return 'Ningún registro coincide'
  if (config.value.canCreate) return `Todavía no hay ${config.value.label.toLowerCase()}`
  if (props.collection === 'siteSettings') return 'Ajustes sin inicializar'
  return `No hay ${config.value.label.toLowerCase()} cargadas`
})

const selectedRecord = computed(() => props.selectedId ? rows.value.find((row) => row.id === props.selectedId) ?? null : null)
const editorOpen = computed(() => props.creating || Boolean(selectedRecord.value))

watch(editorOpen, (open) => {
  if (!open || typeof window === 'undefined') return
  if (!window.matchMedia('(max-width: 1023px)').matches) return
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

/** The editor already saved before emitting this event, so its dirty watcher may still be settling. */
function openOrderFromEditor() {
  if (!canOrder.value) return
  orderOpen.value = true
}

function retry() {
  void store.loadCollection(props.collection, true)
}
</script>

<template>
  <div class="flex min-h-0 flex-1">
    <section
      class="flex min-h-0 w-full shrink-0 flex-col border-line bg-section lg:w-[20rem] lg:border-r xl:w-[22rem] 2xl:w-[24rem]"
      :class="editorOpen ? 'hidden lg:flex' : 'flex'"
      aria-label="Lista de registros"
    >
      <header class="border-b border-line px-4 py-3.5">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">
              <UiIcon :name="config.icon" :size="13" class="text-soft" /> {{ config.label }}
            </p>
            <h2 class="mt-1 font-display text-[19px] font-semibold tracking-[-0.02em] text-ink">{{ config.label }}</h2>
            <p class="mt-1 max-w-[40ch] text-[12px] leading-relaxed text-muted">{{ config.description }}</p>
          </div>
          <button v-if="config.canCreate" type="button" class="admin-btn admin-btn--primary admin-btn--sm shrink-0" @click="emit('create')">
            <UiIcon name="plus" :size="13" /> Nuevo
          </button>
        </div>
        <div class="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ counts.visible }} / {{ counts.total }} registros</span>
          <span class="sr-only" role="status">{{ counts.visible }} de {{ counts.total }} registros visibles.</span>
          <div class="flex items-center gap-3">
            <button
              v-if="canOrder"
              type="button"
              class="admin-btn admin-btn--ghost admin-btn--sm disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="editorDirty"
              :title="editorDirty ? 'Guarda los cambios del editor antes de reordenar.' : 'Cambiar el orden de publicación.'"
              :aria-describedby="editorDirty ? 'admin-order-guard-hint' : undefined"
              @click="openOrder"
            >
              <UiIcon name="grip-vertical" :size="13" /> Cambiar orden
            </button>
            <button v-if="hasActiveFilters" type="button" class="text-[12px] text-soft underline underline-offset-2" @click="clearFilters">Limpiar filtros</button>
          </div>
        </div>
        <p v-if="editorDirty" id="admin-order-guard-hint" class="mt-2 text-[12px] leading-relaxed text-muted">Guarda o descarta los cambios del editor para cambiar el orden.</p>
      </header>

      <div class="space-y-2 border-b border-line px-3 py-2.5">
        <label class="relative block">
          <span class="sr-only">Buscar registros</span>
          <UiIcon name="search" :size="14" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input v-model="search" type="search" :placeholder="config.searchHint" class="admin-control admin-control--search w-full text-[12.5px]" />
        </label>
        <div v-if="filters.length" class="flex flex-wrap gap-1.5">
          <label v-for="filter in filters" :key="filter.key" class="min-w-0 flex-1">
            <span class="mb-1 block font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ filter.label }}</span>
            <select v-model="filterValues[filter.key]" class="admin-control w-full text-[12px]">
              <option v-for="option in filter.options" :key="option.value" :value="option.value">{{ option.label }}</option>
            </select>
          </label>
        </div>
      </div>

      <div ref="listPane" class="admin-scroll min-h-0 flex-1 overflow-y-auto">
        <div v-if="loading" class="p-3">
          <p class="sr-only" role="status">Cargando {{ config.label.toLowerCase() }}…</p>
          <AdminSkeleton :rows="6" compact />
        </div>
        <div v-else-if="loadError" class="p-4">
          <p class="text-[12px] leading-relaxed text-danger" role="alert">{{ describeAdminError(new Error(loadError), 'No se pudo cargar la colección.') }}</p>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm mt-2" @click="retry"><UiIcon name="refresh-cw" :size="12" /> Reintentar</button>
        </div>
        <ul v-else-if="filtered.length" class="divide-y divide-line">
          <li v-for="row in filtered" :key="row.id">
            <a
              :href="adminRecordHref(collection, row.id)"
              class="admin-row block w-full px-3.5 py-3 text-left"
              :data-active="selectedId === row.id && !creating ? 'true' : undefined"
              :aria-current="selectedId === row.id && !creating ? 'true' : undefined"
              @click="openRecord($event, row.id)"
            >
              <span class="flex items-start justify-between gap-2">
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[13px] font-semibold leading-snug text-ink">{{ summary(row).label }}</span>
                  <span v-if="summary(row).secondary" class="mt-0.5 block truncate text-[12px] text-muted">{{ summary(row).secondary }}</span>
                </span>
                <AdminStatusBadge :label="summary(row).status.label" :tone="summary(row).status.tone" />
              </span>
              <span class="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                <span class="font-mono text-[10px] uppercase tracking-[0.06em] text-muted">{{ summary(row).meta }}</span>
                <span v-for="chip in recordStatusChips(collection, row)" :key="chip" class="border border-line px-1 py-0.5 font-mono text-[10px] uppercase tracking-[0.05em] text-muted">{{ chip }}</span>
              </span>
            </a>
          </li>
        </ul>
        <div v-else class="p-3">
          <AdminEmptyState
            :icon="hasActiveFilters ? 'search' : config.icon"
            :title="emptyTitle"
            :description="hasActiveFilters ? 'Prueba otra búsqueda o limpia los filtros.' : config.canCreate ? 'Crea el primero cuando lo necesites.' : props.collection === 'siteSettings' ? 'Ejecuta npm run seed:content para crear el documento main.' : 'No hay registros cargados.'"
            compact
          >
            <button v-if="hasActiveFilters" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="clearFilters">Limpiar filtros</button>
            <button v-else-if="config.canCreate" type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="emit('create')"><UiIcon name="plus" :size="12" /> Crear el primero</button>
          </AdminEmptyState>
        </div>
      </div>
    </section>

    <section ref="editorPane" class="admin-scroll min-w-0 flex-1 overflow-y-auto" :class="editorOpen ? 'block' : 'hidden lg:block'" aria-label="Editor">
      <AdminEditorShell
        v-if="editorOpen && (creating || selectedRecord)"
        :key="`${collection}:${creating ? 'new' : selectedRecord?.id}:${creating}`"
        :collection="collection"
        :record="selectedRecord"
        :creating="creating"
        class="min-h-[calc(100dvh-3.6rem)]"
        @saved="emit('saved', $event)"
        @removed="emit('removed')"
        @cancelled="emit('cancelled')"
        @dirty="onDirty"
        @order="openOrderFromEditor"
        @back="emit('back')"
      />
      <div v-else-if="missingRecord" class="p-6">
        <AdminEmptyState icon="circle-exclamation-point" title="Registro no encontrado" description="Puede que se haya eliminado o que el enlace ya no sea válido.">
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="emit('select', null)">Volver a la lista</button>
        </AdminEmptyState>
      </div>
      <div v-else class="flex min-h-[calc(100dvh-3.6rem)] items-center justify-center p-6">
        <AdminEmptyState
          :icon="config.icon"
          title="Selecciona un registro"
          description="Elige un registro para editarlo."
        >
          <button v-if="config.canCreate" type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="emit('create')"><UiIcon name="plus" :size="12" /> Crear {{ config.singular.toLowerCase() }}</button>
        </AdminEmptyState>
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
