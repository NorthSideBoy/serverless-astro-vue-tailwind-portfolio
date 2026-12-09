<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import type { ArticleBlockType } from '@/data/schemas/article'
import { blockTypes, defaultBlock } from '@/components/admin/lib/blocks'
import AdminBlockEditor from './AdminBlockEditor.vue'
import AdminBlockPicker from './AdminBlockPicker.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { usePointerReorder } from '../usePointerReorder'

const props = withDefaults(defineProps<{
  blocks: Record<string, any>[]
  lang: 'es' | 'en'
  errorFor: (path: string) => string
  prefix: string
  allowed?: readonly ArticleBlockType[]
}>(), {
  allowed: undefined,
})

const availableTypes = computed<readonly ArticleBlockType[]>(() => props.allowed ?? blockTypes)

const addOpen = ref(false)
const insertAt = ref<number | null>(null)
const container = ref<HTMLElement | null>(null)

const blockKeys = new WeakMap<object, string>()
let blockKeySequence = 0

function keyFor(block: object): string {
  let key = blockKeys.get(block)
  if (!key) {
    key = `block-${++blockKeySequence}`
    blockKeys.set(block, key)
  }
  return key
}

const keyedBlocks = computed(() => props.blocks.map((block) => ({ block, key: keyFor(block) })))
const endInsertIndex = computed(() => {
  const footnoteIndex = props.blocks.findIndex((block) => block.type === 'footnotes')
  return footnoteIndex === -1 ? props.blocks.length : footnoteIndex
})
const pickerDisabled = computed<ArticleBlockType[]>(() =>
  props.blocks.some((block) => block.type === 'footnotes') ? ['footnotes'] : [])

const footnoteIds = computed(() => {
  const ids: string[] = []
  for (const block of props.blocks) {
    if (block.type === 'footnotes' && Array.isArray(block.items)) {
      for (const item of block.items) if (item.id) ids.push(String(item.id))
    }
  }
  return ids
})

function errorFor(path: string): string {
  return props.errorFor(path)
}

function openPicker(at: number) {
  insertAt.value = at
  addOpen.value = true
  void nextTick(() => {
    document.querySelector('[data-block-picker]')?.scrollIntoView({ block: 'nearest', behavior: 'auto' })
  })
}

function closePicker() {
  addOpen.value = false
  insertAt.value = null
}

watch(() => props.lang, () => closePicker())

function add(type: ArticleBlockType) {
  const footnoteIndex = props.blocks.findIndex((block) => block.type === 'footnotes')
  if (type === 'footnotes' && footnoteIndex !== -1) return

  let at = insertAt.value ?? props.blocks.length
  if (footnoteIndex !== -1 && at > footnoteIndex) at = footnoteIndex
  if (type === 'footnotes') at = props.blocks.length

  props.blocks.splice(at, 0, defaultBlock(type))
  closePicker()
  void nextTick(() => {
    const element = document.querySelector<HTMLElement>(`[data-block-index="${at}"]`)
    element?.scrollIntoView({ block: 'center', behavior: 'auto' })
    element?.querySelector<HTMLElement>('input, textarea, [contenteditable="true"]')?.focus()
  })
}

function remove(index: number) {
  props.blocks.splice(index, 1)
}

function duplicate(index: number) {
  if (props.blocks[index]?.type === 'footnotes') return
  const clone = JSON.parse(JSON.stringify(props.blocks[index]!)) as Record<string, any>
  delete clone.id
  props.blocks.splice(index + 1, 0, clone)
}

/**
 * Move a block while keeping the footnotes block last. The target is clamped
 * to the position just before the notes, so dragging never produces an
 * invalid document.
 */
function move(from: number, to: number): number {
  const footnoteIndex = props.blocks.findIndex((block) => block.type === 'footnotes')
  if (footnoteIndex !== -1) {
    if (from === footnoteIndex) return from
    const footnoteAfterRemoval = footnoteIndex - (from < footnoteIndex ? 1 : 0)
    to = Math.min(to, footnoteAfterRemoval)
  }
  if (from === to || from < 0 || to < 0 || from >= props.blocks.length || to >= props.blocks.length) return from
  const [block] = props.blocks.splice(from, 1)
  props.blocks.splice(to, 0, block!)
  return to
}

function moveBy(index: number, direction: -1 | 1) {
  move(index, index + direction)
}

function startDrag(index: number, event: PointerEvent) {
  if (props.blocks[index]?.type === 'footnotes') return
  start(index, event)
}

const { draggingIndex, overIndex, start } = usePointerReorder({
  container,
  onMove(from, to) {
    return move(from, to)
  },
})
</script>

<template>
  <div class="space-y-3">
    <p class="sr-only">Arrastra el asa de cada bloque o usa las flechas arriba y abajo con el asa enfocada.</p>
    <div class="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
      <div class="flex items-center gap-2">
        <span class="admin-section-label">Bloques</span>
        <span class="font-mono text-[10px] text-muted">{{ blocks.length }} · mínimo 1</span>
        <span class="font-mono text-[10px] uppercase tracking-[0.08em] text-soft">{{ lang.toUpperCase() }}</span>
      </div>
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :aria-expanded="addOpen" @click="openPicker(endInsertIndex)">
        <UiIcon name="plus" :size="13" /> Añadir bloque
      </button>
    </div>

    <div v-if="!blocks.length" class="border border-dashed border-line-strong/70 bg-page/35 p-6 text-center">
      <UiIcon name="layers" :size="22" class="mx-auto text-soft" />
      <p class="mt-2 font-display text-[15px] font-semibold text-ink">La traducción no tiene bloques</p>
      <p class="mt-1 text-[12px] text-muted">Una traducción necesita al menos un bloque. Añade un párrafo para empezar.</p>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm mt-3" @click="add('paragraph')"><UiIcon name="plus" :size="12" /> Añadir párrafo</button>
      <AdminBlockPicker v-if="addOpen" class="mt-3 text-left" data-block-picker title="Elige el primer bloque" :types="availableTypes" :disabled="pickerDisabled" @pick="add" @close="closePicker" />
    </div>

    <div v-else ref="container" class="space-y-2.5">
      <AdminBlockPicker
        v-if="addOpen && insertAt === 0"
        class="mb-2"
        data-block-picker
        title="Añadir antes del primer bloque"
        :types="availableTypes"
        :disabled="pickerDisabled"
        @pick="add"
        @close="closePicker"
      />
      <div
        v-for="(entry, index) in keyedBlocks"
        :key="entry.key"
        :data-reorder-index="index"
        :data-block-index="index"
      >
        <AdminBlockEditor
          :block="entry.block"
          :index="index"
          :total="blocks.length"
          :footnote-ids="footnoteIds"
          :error-for="errorFor"
          :path-prefix="`${prefix}.${index}`"
          :locked="entry.block.type === 'footnotes'"
          :dragging="draggingIndex === index"
          :drop-target="overIndex === index && draggingIndex !== index"
          @remove="remove(index)"
          @duplicate="duplicate(index)"
          @move-up="moveBy(index, -1)"
          @move-down="moveBy(index, 1)"
          @insert-after="openPicker(index + 1)"
          @drag-start="startDrag(index, $event)"
        />
        <AdminBlockPicker
          v-if="addOpen && insertAt === index + 1"
          class="mt-2"
          data-block-picker
          :title="`Añadir después del bloque ${String(index + 1).padStart(2, '0')}`"
          :types="availableTypes"
          :disabled="pickerDisabled"
          @pick="add"
          @close="closePicker"
        />
      </div>
    </div>

    <div class="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="openPicker(endInsertIndex)"><UiIcon name="plus" :size="13" /> Añadir bloque</button>
      <span v-if="errorFor(prefix)" class="text-[12px] text-danger">{{ errorFor(prefix) }}</span>
    </div>
  </div>
</template>
