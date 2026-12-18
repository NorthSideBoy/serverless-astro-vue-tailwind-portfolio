<script setup lang="ts">
import { computed, ref, useId, watch } from 'vue'
import type { CollectionName } from '@/data/schemas/registry'
import type { AdminRecord } from '@/lib/admin/validation'
import { adminOrderOf, expectedOrderMap, isOrderableCollection } from '@/lib/admin/order'
import { collectionConfigs, recordSummary } from '@/components/admin/lib/collections'
import { recordHeading } from '@/components/admin/lib/factories'
import { formatDate, truncate } from '@/components/admin/lib/format'
import { moveItem } from '@/components/admin/lib/reorder'
import { orderGroupRange, parseOrderPosition, sortRowsForOrder } from '@/components/admin/lib/order'
import { asRecord, asString } from '@/components/admin/lib/shared'
import { describeAdminError } from '@/lib/admin/errors'
import { useAdminStore } from '@/components/admin/lib/store'
import { usePointerReorder } from './usePointerReorder'
import AdminDialog from './ui/AdminDialog.vue'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'

const props = defineProps<{
  open: boolean
  collection: CollectionName
  rows: AdminRecord[]
}>()
const emit = defineEmits<{ close: []; saved: [] }>()
const store = useAdminStore()

const config = computed(() => collectionConfigs[props.collection])
const grouped = computed(() => props.collection === 'articles')
const showStatus = computed(() => props.collection === 'articles' || props.collection === 'projects')
const helpId = useId()
const positionErrorId = useId()

const list = ref<HTMLElement | null>(null)
const ordered = ref<AdminRecord[]>([])
const originalOrders = ref<Record<string, number | null>>({})
const saving = ref(false)
const error = ref('')
const announcement = ref('')
const positionError = ref('')
const positionErrorIndex = ref<number | null>(null)

const ids = computed(() => ordered.value.map((row) => row.id))
const dirty = computed(() => ordered.value.some((row, index) => adminOrderOf(row) !== index))
const summaries = computed(() => new Map(
  ordered.value.map((row) => [row.id, recordSummary(props.collection, row)]),
))
const ranges = computed(() => ordered.value.map((_, index) => orderGroupRange(ordered.value, index, grouped.value)))

const listLabel = computed(() => props.collection === 'reviews'
  ? 'Reseñas aprobadas en orden'
  : `${config.value.label} en orden de publicación`)

const emptyTitle = computed(() => props.collection === 'reviews'
  ? 'No hay reseñas aprobadas'
  : 'No hay registros para ordenar')

const emptyDescription = computed(() => props.collection === 'reviews'
  ? 'Aprueba una reseña para poder ordenarla aquí.'
  : 'Crea un registro para poder ordenarlo aquí.')

const singleDescription = computed(() => props.collection === 'reviews'
  ? 'Solo hay una reseña aprobada: ya ocupa la posición 1. Aprueba otra para poder cambiar el orden.'
  : 'Solo hay un registro: ya ocupa la posición 1. Crea otro para poder cambiar el orden.')

const { draggingIndex, overIndex, start } = usePointerReorder({
  container: list,
  resolveTarget(from, to) {
    return clampTarget(from, to)
  },
  onMove(from, to) {
    return moveTo(from, to)
  },
})

watch(() => props.open, (open) => {
  if (!open) return
  resetWith(sortRowsForOrder(props.collection, props.rows))
}, { immediate: true })

function resetWith(rows: AdminRecord[]) {
  ordered.value = rows
  originalOrders.value = expectedOrderMap(rows)
  error.value = ''
  announcement.value = ''
  positionError.value = ''
  positionErrorIndex.value = null
}

async function reload() {
  error.value = ''
  try {
    await store.loadCollection(props.collection, true)
    const fresh = props.collection === 'reviews'
      ? store.records.reviews.filter((row) => row.data.approved === true)
      : store.records[props.collection]
    resetWith(sortRowsForOrder(props.collection, fresh))
    store.notify('Lista actualizada.', 'info')
  } catch (cause) {
    error.value = describeAdminError(cause, 'No se pudo recargar la lista.')
  }
}

function heading(row: AdminRecord): string {
  return recordHeading(props.collection, row.data)
}

function summaryOf(row: AdminRecord) {
  return summaries.value.get(row.id)!
}

function rangeFor(index: number) {
  return ranges.value[index] ?? { start: 0, end: ordered.value.length - 1 }
}

function clampTarget(from: number, to: number): number {
  const range = rangeFor(from)
  return Math.min(Math.max(to, range.start), range.end)
}

function moveTo(from: number, to: number): number {
  const target = clampTarget(from, to)
  if (target === from) return from
  ordered.value = moveItem(ordered.value, from, target)
  positionError.value = ''
  positionErrorIndex.value = null
  announcement.value = `Movida a la posición ${target + 1}.`
  return target
}

function moveBy(index: number, direction: -1 | 1) {
  moveTo(index, index + direction)
}

function commitPosition(index: number, event: Event) {
  const input = event.target as HTMLInputElement
  const parsed = parseOrderPosition(input.value, ordered.value.length)
  const range = rangeFor(index)

  if (parsed === null) {
    input.value = String(index + 1)
    positionError.value = `Escribe una posición entre 1 y ${ordered.value.length}.`
    positionErrorIndex.value = index
    return
  }

  if (parsed < range.start || parsed > range.end) {
    input.value = String(index + 1)
    positionError.value = grouped.value
      ? `La fecha manda: mueve este artículo entre las posiciones ${range.start + 1} y ${range.end + 1}.`
      : `Escribe una posición entre ${range.start + 1} y ${range.end + 1}.`
    positionErrorIndex.value = index
    return
  }

  positionError.value = ''
  positionErrorIndex.value = null
  moveTo(index, parsed)
}

function metaOf(row: AdminRecord): string {
  const data = asRecord(row.data)
  if (props.collection === 'articles') {
    return data.status === 'published'
      ? `Publicado el ${formatDate(data.publishedAt)}`
      : 'Borrador · no aparece en el blog'
  }
  if (props.collection === 'projects' && data.visibility === 'private') {
    return 'No aparece en el sitio'
  }
  if (props.collection === 'reviews') {
    return truncate(asString(data.quote))
  }
  return summaryOf(row).secondary
}

async function save() {
  if (saving.value || !dirty.value) return
  if (!isOrderableCollection(props.collection)) {
    error.value = 'Esta colección no admite orden de publicación.'
    return
  }
  saving.value = true
  error.value = ''
  try {
    await store.reorderCollection(props.collection, ids.value, originalOrders.value)
    store.notify('Orden de publicación guardado.', 'success')
    emit('saved')
    emit('close')
  } catch (cause) {
    error.value = describeAdminError(cause, 'No se pudo guardar el orden.')
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <AdminDialog
    :open="open"
    title="Orden de publicación"
    size="lg"
    :dismissible="!saving"
    @close="emit('close')"
  >
    <p :id="helpId" class="sr-only">
      Arrastra el asa o usa las flechas arriba y abajo. También puedes escribir una posición y salir del campo para aplicarla.
    </p>

    <div v-if="ordered.length" class="space-y-2">
      <p v-if="grouped" class="border border-line bg-panel/10 px-2.5 py-2 text-[12px] leading-relaxed text-muted">
        <UiIcon name="calendar" :size="12" class="mr-1 inline text-soft" />
        Los borradores van al final; cada artículo se mueve dentro de su fecha.
      </p>
      <p v-if="ordered.length === 1" class="border border-line bg-panel/10 px-2.5 py-2 text-[12px] leading-relaxed text-muted">
        <UiIcon name="circle-exclamation-point" :size="12" class="mr-1 inline text-soft" />
        {{ singleDescription }}
      </p>

      <div ref="list" class="grid gap-1.5" role="list" :aria-label="listLabel">
        <div
          v-for="(row, index) in ordered"
          :key="row.id"
          role="listitem"
          class="admin-order-row border bg-page/55 px-2 py-1.5 transition motion-reduce:transition-none"
          :class="[
            draggingIndex === index ? 'border-soft opacity-60' : 'border-line',
            overIndex === index && draggingIndex !== index ? 'border-soft/70' : '',
          ]"
          :data-reorder-index="index"
        >
          <button
            type="button"
            class="admin-order-row__handle admin-drag-handle admin-icon-btn shrink-0"
            :disabled="ordered.length < 2"
            :aria-label="`Reordenar ${heading(row)}`"
            :aria-describedby="helpId"
            @pointerdown.prevent="start(index, $event)"
            @keydown.up.prevent="moveBy(index, -1)"
            @keydown.down.prevent="moveBy(index, 1)"
          >
            <UiIcon name="grip-vertical" :size="15" />
          </button>

          <span class="admin-order-row__position flex min-w-0 shrink-0 items-center gap-1">
            <label>
              <span class="sr-only">Posición de {{ heading(row) }}</span>
              <input
                class="admin-order-position admin-control"
                type="number"
                :value="index + 1"
                :min="rangeFor(index).start + 1"
                :max="rangeFor(index).end + 1"
                :disabled="ordered.length < 2"
                step="1"
                inputmode="numeric"
                :aria-describedby="positionErrorIndex === index ? `${helpId} ${positionErrorId}` : helpId"
                :aria-invalid="positionErrorIndex === index ? 'true' : undefined"
                @change="commitPosition(index, $event)"
              />
            </label>
            <span class="font-mono text-[11px] text-muted">/{{ ordered.length }}</span>
          </span>

          <span class="admin-order-row__body min-w-0">
            <span class="flex min-w-0 items-center gap-2">
              <span class="block min-w-0 truncate text-[12.5px] font-semibold text-ink">{{ heading(row) }}</span>
              <span v-if="showStatus" class="hidden shrink-0 sm:inline-flex">
                <AdminStatusBadge
                  :label="summaryOf(row).status.label"
                  :tone="summaryOf(row).status.tone"
                />
              </span>
            </span>
            <span class="mt-0.5 block truncate text-[12px] text-muted">{{ metaOf(row) }}</span>
          </span>

          <span class="admin-order-row__actions flex shrink-0 items-center gap-0.5">
            <button
              type="button"
              class="admin-icon-btn"
              :disabled="index === rangeFor(index).start"
              :aria-label="`Subir ${heading(row)}`"
              @click="moveBy(index, -1)"
            >
              <UiIcon name="arrow-up" :size="12" />
            </button>
            <button
              type="button"
              class="admin-icon-btn"
              :disabled="index === rangeFor(index).end"
              :aria-label="`Bajar ${heading(row)}`"
              @click="moveBy(index, 1)"
            >
              <UiIcon name="arrow-down" :size="12" />
            </button>
          </span>
        </div>
      </div>

      <p
        v-if="positionError"
        :id="positionErrorId"
        class="border border-danger/30 bg-danger/[0.04] px-2.5 py-2 text-[12px] leading-relaxed text-danger"
        role="alert"
      >
        {{ positionError }}
      </p>
    </div>

    <AdminEmptyState
      v-else
      compact
      :icon="config.icon"
      :title="emptyTitle"
      :description="emptyDescription"
    />

    <div v-if="error" class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">
      <p role="alert">{{ error }}</p>
      <button type="button" class="mt-1.5 text-[12px] underline underline-offset-2" @click="reload">Recargar lista</button>
    </div>
    <p class="sr-only" aria-live="polite">{{ announcement }}</p>

    <template #footer>
      <span class="mr-auto hidden font-mono text-[11px] uppercase tracking-[0.08em] text-muted sm:inline">
        {{ ordered.length }} {{ ordered.length === 1 ? 'registro' : 'registros' }}
      </span>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="saving" @click="emit('close')">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="saving || !dirty" @click="save">
        <Spinner v-if="saving" size="xs" tone="on-primary" /><UiIcon v-else name="save" :size="13" /> {{ saving ? 'Guardando…' : 'Guardar orden' }}
      </button>
    </template>
  </AdminDialog>
</template>

<style scoped>
.admin-order-row {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 0.5rem;
}

.admin-order-position.admin-control {
  width: 2.5rem;
  min-width: 2.5rem;
  padding: 0.2rem 0.1rem;
  text-align: center;
  font-family: var(--font-mono);
  font-size: 11px;
}

.admin-order-position::-webkit-inner-spin-button,
.admin-order-position::-webkit-outer-spin-button {
  margin: 0;
  opacity: 0.35;
}

@media (max-width: 640px) {
  .admin-order-row {
    grid-template-columns: auto auto minmax(0, 1fr);
    grid-template-areas:
      'handle position actions'
      'body body body';
    align-items: center;
    gap: 0.375rem 0.5rem;
  }
  .admin-order-row__handle { grid-area: handle; }
  .admin-order-row__position { grid-area: position; }
  .admin-order-row__body { grid-area: body; }
  .admin-order-row__actions { grid-area: actions; justify-self: end; }
}

@media (max-width: 1023px), (pointer: coarse) {
  .admin-order-position.admin-control { font-size: 1rem; }
}
</style>
