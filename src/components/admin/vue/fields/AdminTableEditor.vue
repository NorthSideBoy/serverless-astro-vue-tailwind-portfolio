<script setup lang="ts">
import { computed } from 'vue'
import AdminField from './AdminField.vue'
import AdminInlineEditor from './AdminInlineEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { textNode } from '@/components/admin/lib/blocks'

const props = defineProps<{
  block: Record<string, any>
  footnoteIds: string[]
  errorFor: (path: string) => string
  pathPrefix: string
}>()

const rows = computed(() => (Array.isArray(props.block.rows) ? props.block.rows : []) as { cells: { segments: unknown[]; align?: string }[] }[])
const columns = computed(() => rows.value[0]?.cells.length ?? 1)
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

function addColumn() {
  if (props.block.head && Array.isArray(props.block.head.cells)) props.block.head.cells.push(newCell())
  for (const row of rows.value) {
    if (!Array.isArray(row.cells)) row.cells = []
    row.cells.push(newCell())
  }
}

function removeColumn(index: number) {
  if (columns.value <= 1) return
  if (props.block.head && Array.isArray(props.block.head.cells)) props.block.head.cells.splice(index, 1)
  for (const row of rows.value) {
    if (Array.isArray(row.cells)) row.cells.splice(index, 1)
  }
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
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="columns <= 1" @click="removeColumn(columns - 1)">Quitar última columna</button>
    </div>
    <div class="admin-table-editor overflow-x-auto">
      <table class="w-full border-collapse" aria-label="Contenido de la tabla">
        <thead v-if="hasHead">
          <tr class="admin-inset-band">
            <th v-for="(cell, cellIndex) in block.head.cells" :key="`head-${cellIndex}`" class="border border-line p-1.5 align-top">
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
                :aria-label="`Cabecera ${cellIndex + 1}`"
                placeholder="Cabecera"
                @update:model-value="cell.segments = $event"
              />
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, rowIndex) in rows" :key="rowIndex">
            <td v-for="(cell, cellIndex) in row.cells" :key="`${rowIndex}-${cellIndex}`" class="border border-line p-1.5 align-top">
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
                :aria-label="`Celda ${rowIndex + 1}.${cellIndex + 1}`"
                placeholder="Celda"
                @update:model-value="cell.segments = $event"
              />
            </td>
            <td class="w-8 border border-line align-middle">
              <button type="button" class="admin-icon-btn mx-auto" :disabled="rows.length <= 1" :aria-label="`Eliminar fila ${rowIndex + 1}`" @click="removeRow(rowIndex)"><UiIcon name="trash" :size="12" /></button>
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
}
</style>
