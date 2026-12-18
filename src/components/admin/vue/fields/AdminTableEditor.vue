<script setup lang="ts">
import { computed } from 'vue'
import AdminField from './AdminField.vue'
import AdminInlineEditor from './AdminInlineEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { textNode } from '@/components/admin/lib/blocks'
import { vAdminMenu } from '../adminMenu'

const props = defineProps<{
  block: Record<string, any>
  footnoteIds: string[]
  errorFor: (path: string) => string
  pathPrefix: string
}>()

const rows = computed(() => (Array.isArray(props.block.rows) ? props.block.rows : []) as { cells: { segments: unknown[]; align?: string }[] }[])
const columns = computed(() => rows.value[0]?.cells.length ?? 1)
const columnIndexes = computed(() => Array.from({ length: columns.value }, (_, index) => index))
const hasHead = computed(() => Boolean(props.block.head))

function newCell() {
  return { segments: [textNode('')] }
}

function addRow() {
  if (!Array.isArray(props.block.rows)) props.block.rows = []
  props.block.rows.push({ cells: Array.from({ length: columns.value }, newCell) })
}

function removeRow(index: number) {
  if (rows.value.length <= 1) return
  props.block.rows.splice(index, 1)
}

function moveRow(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= rows.value.length) return
  const [row] = props.block.rows.splice(index, 1)
  props.block.rows.splice(target, 0, row)
}

function addColumn() {
  insertColumn(columns.value)
}

function insertColumn(at: number) {
  if (props.block.head && Array.isArray(props.block.head.cells)) props.block.head.cells.splice(at, 0, newCell())
  for (const row of rows.value) {
    if (!Array.isArray(row.cells)) row.cells = []
    row.cells.splice(at, 0, newCell())
  }
}

function removeColumn(index: number) {
  if (columns.value <= 1) return
  if (props.block.head && Array.isArray(props.block.head.cells)) props.block.head.cells.splice(index, 1)
  for (const row of rows.value) {
    if (Array.isArray(row.cells)) row.cells.splice(index, 1)
  }
}

function closeMenu(event: MouseEvent) {
  ;(event.currentTarget as HTMLElement | null)?.closest('details')?.removeAttribute('open')
}

function toggleHead() {
  if (props.block.head) {
    delete props.block.head
  } else {
    props.block.head = { cells: Array.from({ length: columns.value }, newCell) }
  }
}
</script>

<template>
  <div class="space-y-3">
    <AdminField label="Pie de tabla" optional>
      <input :value="block.caption ?? ''" class="admin-control w-full text-[13px]" placeholder="Descripción de la tabla" @input="block.caption = ($event.target as HTMLInputElement).value || undefined" />
    </AdminField>
    <div class="flex flex-wrap items-center gap-2">
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="toggleHead">
        <UiIcon name="table" :size="12" /> {{ hasHead ? 'Quitar cabecera' : 'Añadir cabecera' }}
      </button>
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addRow"><UiIcon name="plus" :size="12" /> Fila</button>
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addColumn"><UiIcon name="plus" :size="12" /> Columna</button>
      <details v-for="columnIndex in columnIndexes" :key="columnIndex" v-admin-menu class="relative">
        <summary class="admin-btn admin-btn--quiet admin-btn--sm list-none">Columna {{ columnIndex + 1 }} ▾</summary>
        <div class="admin-document-menu z-30">
          <button type="button" @click="insertColumn(columnIndex); closeMenu($event)"><UiIcon name="arrow-left" :size="13" /> Insertar columna a la izquierda</button>
          <button type="button" @click="insertColumn(columnIndex + 1); closeMenu($event)"><UiIcon name="arrow-right" :size="13" /> Insertar columna a la derecha</button>
          <button type="button" class="text-danger" :disabled="columns <= 1" @click="removeColumn(columnIndex); closeMenu($event)"><UiIcon name="trash" :size="13" /> Eliminar columna {{ columnIndex + 1 }}</button>
        </div>
      </details>
    </div>
    <div class="admin-table-editor overflow-x-auto">
      <table class="w-full border-collapse" aria-label="Contenido de la tabla">
        <thead v-if="hasHead">
          <tr class="admin-inset-band">
            <th v-for="(cell, cellIndex) in block.head.cells" :key="`head-${cellIndex}`" class="admin-table-cell border border-line p-1.5 align-top">
              <div class="mb-1 flex items-center justify-between gap-1">
                <span class="admin-section-label">Cabecera {{ cellIndex + 1 }}</span>
                <select :value="cell.align ?? ''" class="admin-control admin-control--compact" :aria-label="`Alineación cabecera ${cellIndex + 1}`" @change="cell.align = ($event.target as HTMLSelectElement).value || undefined">
                  <option value="">—</option><option value="left">Izq.</option><option value="center">Centro</option><option value="right">Der.</option>
                </select>
              </div>
              <AdminInlineEditor
                :model-value="cell.segments ?? []"
                :footnote-ids="footnoteIds"
                :invalid="Boolean(errorFor(`${pathPrefix}.head.cells.${cellIndex}.segments`))"
                dense
                show-toolbar-when-focused
                :aria-label="`Cabecera ${cellIndex + 1}`"
                placeholder="Cabecera"
                @update:model-value="cell.segments = $event"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, rowIndex) in rows" :key="rowIndex">
            <td v-for="(cell, cellIndex) in row.cells" :key="`${rowIndex}-${cellIndex}`" class="admin-table-cell border border-line p-1.5 align-top">
              <div class="mb-1 flex items-center justify-between gap-1">
                <span class="text-[12px] text-muted">Fila {{ rowIndex + 1 }} · Col. {{ cellIndex + 1 }}</span>
                <select :value="cell.align ?? ''" class="admin-control admin-control--compact" :aria-label="`Alineación celda ${rowIndex + 1}.${cellIndex + 1}`" @change="cell.align = ($event.target as HTMLSelectElement).value || undefined">
                  <option value="">—</option><option value="left">Izq.</option><option value="center">Centro</option><option value="right">Der.</option>
                </select>
              </div>
              <AdminInlineEditor
                :model-value="cell.segments ?? []"
                :footnote-ids="footnoteIds"
                :invalid="Boolean(errorFor(`${pathPrefix}.rows.${rowIndex}.cells.${cellIndex}.segments`))"
                dense
                show-toolbar-when-focused
                :aria-label="`Celda ${rowIndex + 1}.${cellIndex + 1}`"
                placeholder="Celda"
                @update:model-value="cell.segments = $event"
              />
            </td>
            <td class="admin-table-actions w-11 border border-line align-middle">
              <div class="flex flex-col items-center">
                <button type="button" class="admin-icon-btn" :disabled="rowIndex === 0" :aria-label="`Mover fila ${rowIndex + 1} arriba`" @click="moveRow(rowIndex, -1)"><UiIcon name="arrow-up" :size="12" /></button>
                <button type="button" class="admin-icon-btn" :disabled="rowIndex === rows.length - 1" :aria-label="`Mover fila ${rowIndex + 1} abajo`" @click="moveRow(rowIndex, 1)"><UiIcon name="arrow-down" :size="12" /></button>
                <button type="button" class="admin-icon-btn" :disabled="rows.length <= 1" :aria-label="`Eliminar fila ${rowIndex + 1}`" @click="removeRow(rowIndex)"><UiIcon name="trash" :size="12" /></button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<style scoped>
.admin-table-editor { container: table-editor / inline-size; }
@container table-editor (width < 34rem) {
  table, thead, tbody, tr, th, td { display: block; width: 100%; }
  thead tr, tbody tr { border: 1px solid var(--c-line); }
  thead { margin-bottom: .75rem; }
  tr + tr { margin-top: .75rem; }
  th, td { border: 0; border-bottom: 1px solid var(--c-line); }
  tr > :last-child { border-bottom: 0; }
  td:last-child button { margin-right: 0; }
  td:last-child > div { flex-direction: row; justify-content: flex-end; }
}
</style>
