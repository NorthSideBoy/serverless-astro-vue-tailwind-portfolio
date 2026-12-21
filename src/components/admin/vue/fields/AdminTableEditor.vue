<script setup lang="ts">
import { computed } from 'vue'
import AdminField from './AdminField.vue'
import AdminInlineEditor from './AdminInlineEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { textNode } from '@/components/admin/lib/blocks'
import { vAdminMenu } from '../adminMenu'

type TableCell = { segments: unknown[]; align?: string }
type TableRow = { cells: TableCell[] }

const props = defineProps<{
  footnoteIds: string[]
  errorFor: (path: string) => string
  pathPrefix: string
}>()
const block = defineModel<Record<string, any>>('block', { required: true })

const rows = computed(() => (Array.isArray(block.value.rows) ? block.value.rows : []) as TableRow[])
const columns = computed(() => rows.value[0]?.cells.length ?? 1)
const columnIndexes = computed(() => Array.from({ length: columns.value }, (_, index) => index))
const hasHead = computed(() => Boolean(block.value.head))

function patch(changes: Record<string, unknown>) {
  block.value = { ...block.value, ...changes }
}

function patchWithout(key: string) {
  const next = { ...block.value }
  delete next[key]
  block.value = next
}

function newCell(): TableCell {
  return { segments: [textNode('')] }
}

function setRows(nextRows: TableRow[]) {
  patch({ rows: nextRows })
}

function patchRow(rowIndex: number, nextRow: TableRow) {
  setRows(rows.value.map((row, index) => index === rowIndex ? nextRow : row))
}

function patchCell(rowIndex: number, cellIndex: number, patchCellData: Partial<TableCell>) {
  const row = rows.value[rowIndex]
  if (!row) return
  patchRow(rowIndex, {
    ...row,
    cells: row.cells.map((cell, index) => index === cellIndex ? { ...cell, ...patchCellData } : cell),
  })
}

function addRow() {
  setRows([...rows.value, { cells: Array.from({ length: columns.value }, newCell) }])
}

function removeRow(index: number) {
  if (rows.value.length <= 1) return
  setRows(rows.value.filter((_, rowIndex) => rowIndex !== index))
}

function moveRow(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= rows.value.length) return
  const next = [...rows.value]
  const [row] = next.splice(index, 1)
  next.splice(target, 0, row!)
  setRows(next)
}

function addColumn() {
  insertColumn(columns.value)
}

function insertColumn(at: number) {
  const head = block.value.head
  const nextHead = head && Array.isArray(head.cells)
    ? { ...head, cells: head.cells.map((cell: TableCell) => ({ ...cell })).filter(Boolean) }
    : head
  if (nextHead && Array.isArray(nextHead.cells)) nextHead.cells.splice(at, 0, newCell())
  const nextRows = rows.value.map((row) => {
    const cells = Array.isArray(row.cells) ? row.cells.map((cell) => ({ ...cell })) : []
    cells.splice(at, 0, newCell())
    return { ...row, cells }
  })
  block.value = {
    ...block.value,
    ...(nextHead ? { head: nextHead } : {}),
    rows: nextRows,
  }
}

function removeColumn(index: number) {
  if (columns.value <= 1) return
  const head = block.value.head
  const nextHead = head && Array.isArray(head.cells)
    ? { ...head, cells: head.cells.filter((_: TableCell, cellIndex: number) => cellIndex !== index) }
    : head
  const nextRows = rows.value.map((row) => ({
    ...row,
    cells: Array.isArray(row.cells)
      ? row.cells.filter((_, cellIndex) => cellIndex !== index)
      : [],
  }))
  block.value = {
    ...block.value,
    ...(nextHead ? { head: nextHead } : {}),
    rows: nextRows,
  }
}

function patchHeadCell(cellIndex: number, changes: Partial<TableCell>) {
  const head = block.value.head
  if (!head || !Array.isArray(head.cells)) return
  patch({
    head: {
      ...head,
      cells: head.cells.map((cell: TableCell, index: number) =>
        index === cellIndex ? { ...cell, ...changes } : cell),
    },
  })
}

function closeMenu(event: MouseEvent) {
  ;(event.currentTarget as HTMLElement | null)?.closest('details')?.removeAttribute('open')
}

function toggleHead() {
  if (block.value.head) {
    patchWithout('head')
  } else {
    patch({ head: { cells: Array.from({ length: columns.value }, newCell) } })
  }
}
</script>

<template>
  <div class="space-y-3">
    <AdminField label="Pie de tabla" optional>
      <input :value="block.caption ?? ''" class="admin-control w-full text-[13px]" placeholder="Descripción de la tabla" @input="patch({ caption: ($event.target as HTMLInputElement).value || undefined })" />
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
                <select :value="cell.align ?? ''" class="admin-control admin-control--compact" :aria-label="`Alineación cabecera ${cellIndex + 1}`" @change="patchHeadCell(cellIndex, { align: ($event.target as HTMLSelectElement).value || undefined })">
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
                @update:model-value="patchHeadCell(cellIndex, { segments: $event })"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, rowIndex) in rows" :key="rowIndex">
            <td v-for="(cell, cellIndex) in row.cells" :key="`${rowIndex}-${cellIndex}`" class="admin-table-cell border border-line p-1.5 align-top">
              <div class="mb-1 flex items-center justify-between gap-1">
                <span class="text-[12px] text-muted">Fila {{ rowIndex + 1 }} · Col. {{ cellIndex + 1 }}</span>
                <select :value="cell.align ?? ''" class="admin-control admin-control--compact" :aria-label="`Alineación celda ${rowIndex + 1}.${cellIndex + 1}`" @change="patchCell(rowIndex, cellIndex, { align: ($event.target as HTMLSelectElement).value || undefined })">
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
                @update:model-value="patchCell(rowIndex, cellIndex, { segments: $event })"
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
