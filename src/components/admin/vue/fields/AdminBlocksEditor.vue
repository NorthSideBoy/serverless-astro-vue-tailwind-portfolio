<script setup lang="ts">
import { sectionProseKey } from '@/components/admin/lib/context'
import { computed, nextTick, provide, reactive, ref, toRaw, watch } from 'vue'
import type { ArticleBlockType, InlineNode } from '@/data/schemas/article'
import { blockMeta, blockTypes, defaultBlock, textNode, type BlockTransformKind } from '@/components/admin/lib/blocks'
import { computeArticleStats } from '@/components/admin/lib/articles'
import AdminBlockEditor from './AdminBlockEditor.vue'
import AdminBlockPicker from './AdminBlockPicker.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { usePointerReorder } from '../usePointerReorder'

const props = withDefaults(defineProps<{
  lang: 'es' | 'en'
  errorFor: (path: string) => string
  prefix: string
  allowed?: readonly ArticleBlockType[]
  max?: number
  errors?: Record<string, string[]>
}>(), {
  allowed: undefined,
  errors: undefined,
})
const blocks = defineModel<Record<string, any>[]>('blocks', { default: () => [] })

const availableTypes = computed<readonly ArticleBlockType[]>(() => props.allowed ?? blockTypes)
const allowedLabels = computed(() => props.allowed
  ? props.allowed.map(type => blockMeta[type]?.label ?? type).join(' · ')
  : '')
provide(sectionProseKey, !availableTypes.value.includes('footnotes'))
const full = computed(() => props.max !== undefined && blocks.value.length >= props.max)

const addOpen = ref(false)
const insertAt = ref<number | null>(null)
const replaceIndex = ref<number | null>(null)
const collapsedKeys = reactive(new Set<string>())
const container = ref<HTMLElement | null>(null)
const root = ref<HTMLElement | null>(null)
let pickerTrigger: HTMLElement | null = null

const blockKeys = new WeakMap<object, string>()
let blockKeySequence = 0

function keyFor(block: object): string {
  const raw = toRaw(block)
  let key = blockKeys.get(raw)
  if (!key) {
    key = `block-${++blockKeySequence}`
    blockKeys.set(raw, key)
  }
  return key
}

function transferKey(from: object, to: object) {
  const key = blockKeys.get(toRaw(from))
  if (key) blockKeys.set(toRaw(to), key)
}

function update(next: Record<string, any>[]) {
  blocks.value = next
}

function replaceAt(index: number, nextBlock: Record<string, any>) {
  const current = blocks.value[index]
  if (!current) return
  transferKey(current, nextBlock)
  update(blocks.value.map((block, blockIndex) => blockIndex === index ? nextBlock : block))
}

const keyedBlocks = computed(() => blocks.value.map((block) => ({ block, key: keyFor(block) })))

function blockHasError(index: number): boolean {
  const prefix = `${props.prefix}.${index}`
  return Object.keys(props.errors ?? {}).some((key) => key === prefix || key.startsWith(`${prefix}.`))
}

function isCollapsed(key: string, index: number): boolean {
  return collapsedKeys.has(key) && !blockHasError(index)
}

function toggleBlock(key: string) {
  if (collapsedKeys.has(key)) collapsedKeys.delete(key)
  else collapsedKeys.add(key)
}

const allCollapsed = computed(() => keyedBlocks.value.length > 0 && keyedBlocks.value.every((entry, index) => isCollapsed(entry.key, index)))

function toggleAll() {
  if (allCollapsed.value) collapsedKeys.clear()
  else keyedBlocks.value.forEach((entry) => collapsedKeys.add(entry.key))
}

watch(() => props.errors, () => {
  keyedBlocks.value.forEach((entry, index) => {
    if (blockHasError(index)) collapsedKeys.delete(entry.key)
  })
}, { deep: true })

const endInsertIndex = computed(() => {
  const footnoteIndex = blocks.value.findIndex((block) => block.type === 'footnotes')
  return footnoteIndex === -1 ? blocks.value.length : footnoteIndex
})
const pickerDisabled = computed<ArticleBlockType[]>(() =>
  blocks.value.some((block) => block.type === 'footnotes') ? ['footnotes'] : [])

const footnoteIds = computed(() => {
  const ids: string[] = []
  for (const block of blocks.value) {
    if (block.type === 'footnotes' && Array.isArray(block.items)) {
      for (const item of block.items) if (item.id) ids.push(String(item.id))
    }
  }
  return ids
})

const stats = computed(() => computeArticleStats(blocks.value))

const hasFootnotesBlock = computed(() => blocks.value.some((block) => block.type === 'footnotes'))

const pickerTitle = computed(() => {
  if (replaceIndex.value !== null) return 'Cambiar este bloque'
  if (insertAt.value === null) return 'Añadir bloque'
  if (insertAt.value === 0) return 'Añadir antes del primer bloque'
  if (insertAt.value === endInsertIndex.value) {
    return hasFootnotesBlock.value
      ? 'Añadir bloque al final (antes de las notas)'
      : 'Añadir bloque al final'
  }
  return `Añadir bloque en la posición ${insertAt.value + 1}`
})

function errorFor(path: string): string {
  return props.errorFor(path)
}

function focusBlockControl(index: number, position: 'start' | 'end' = 'end') {
  void nextTick(() => {
    const element = root.value?.querySelector<HTMLElement>(`[data-block-index="${index}"]`)
    const control = element?.querySelector<HTMLElement>('[contenteditable="true"]')
      ?? element?.querySelector<HTMLElement>('input:not([type="file"], [type="checkbox"]), textarea, [data-field-action], select')
      ?? element?.querySelector<HTMLElement>('[data-block-toggle]')
    if (!control) return
    control.focus({ preventScroll: true })
    if (control.isContentEditable) {
      const range = document.createRange()
      range.selectNodeContents(control)
      range.collapse(position === 'start')
      const selection = window.getSelection()
      selection?.removeAllRanges()
      selection?.addRange(range)
    }
    control.scrollIntoView({ block: 'center', behavior: 'instant' })
  })
}

function openPicker(at: number, replace = false) {
  pickerTrigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
  replaceIndex.value = replace ? at : null
  insertAt.value = replace ? at + 1 : at
  addOpen.value = true
  void nextTick(() => {
    const picker = root.value?.querySelector<HTMLElement>('[data-block-picker]')
    picker?.querySelector<HTMLElement>('input[type="search"], input')?.focus({ preventScroll: true })
    picker?.scrollIntoView({ block: 'nearest', behavior: 'instant' })
  })
}

function closePicker() {
  if (root.value?.querySelector('[data-block-picker]')?.contains(document.activeElement)) pickerTrigger?.focus()
  pickerTrigger = null
  addOpen.value = false
  insertAt.value = null
  replaceIndex.value = null
}

watch(() => props.lang, () => closePicker())

function replaceBlock(index: number, type: ArticleBlockType) {
  const current = blocks.value[index]
  if (!current) return
  const next = defaultBlock(type) as Record<string, any>
  if (current.id && type !== 'footnotes') next.id = current.id
  collapsedKeys.delete(keyFor(current))
  replaceAt(index, next)
}

function add(type: ArticleBlockType) {
  if (!availableTypes.value.includes(type) || (full.value && replaceIndex.value === null)) return
  if (replaceIndex.value !== null) {
    const index = replaceIndex.value
    if (type === 'footnotes') return
    replaceBlock(index, type)
    pickerTrigger = null
    closePicker()
    focusBlockControl(index, 'start')
    return
  }
  const footnoteIndex = blocks.value.findIndex((block) => block.type === 'footnotes')
  if (type === 'footnotes' && footnoteIndex !== -1) return

  let at = insertAt.value ?? blocks.value.length
  if (footnoteIndex !== -1 && at > footnoteIndex) at = footnoteIndex
  if (type === 'footnotes') at = blocks.value.length

  const next = [...blocks.value]
  next.splice(at, 0, defaultBlock(type) as Record<string, any>)
  update(next)
  const insertedKey = keyFor(next[at]!)
  collapsedKeys.delete(insertedKey)
  pickerTrigger = null
  closePicker()
  focusBlockControl(at, 'start')
}

function remove(index: number) {
  update(blocks.value.filter((_, blockIndex) => blockIndex !== index))
}

function duplicate(index: number) {
  if (full.value) return
  const source = blocks.value[index]
  if (!source || source.type === 'footnotes') return
  const clone = JSON.parse(JSON.stringify(source)) as Record<string, any>
  delete clone.id
  const next = [...blocks.value]
  next.splice(index + 1, 0, clone)
  update(next)
  const cloneKey = keyFor(next[index + 1]!)
  collapsedKeys.delete(cloneKey)
  focusBlockControl(index + 1, 'start')
}

function move(from: number, to: number): number {
  const footnoteIndex = blocks.value.findIndex((block) => block.type === 'footnotes')
  if (footnoteIndex !== -1) {
    if (from === footnoteIndex) return from
    const footnoteAfterRemoval = footnoteIndex - (from < footnoteIndex ? 1 : 0)
    to = Math.min(to, footnoteAfterRemoval)
  }
  if (from === to || from < 0 || to < 0 || from >= blocks.value.length || to >= blocks.value.length) return from
  const next = [...blocks.value]
  const [block] = next.splice(from, 1)
  next.splice(to, 0, block!)
  update(next)
  return to
}

function moveBy(index: number, direction: -1 | 1) {
  move(index, index + direction)
}

function onSplit(index: number, before: InlineNode[], after: InlineNode[]) {
  const block = blocks.value[index]
  if (!block) return
  const beforeSegments = before.length ? before : [textNode('')]
  const afterSegments = after.length ? after : [textNode('')]
  const next = blocks.value.map((entry, blockIndex) =>
    blockIndex === index ? { ...entry, segments: beforeSegments } : entry)
  const footnoteIndex = next.findIndex((entry) => entry.type === 'footnotes')
  let target = index + 1
  if (footnoteIndex !== -1 && target > footnoteIndex) target = footnoteIndex
  next.splice(target, 0, { type: 'paragraph', segments: afterSegments })
  update(next)
  const key = keyFor(next[target]!)
  collapsedKeys.delete(key)
  closePicker()
  focusBlockControl(target, 'start')
}

function isTextBlock(block: Record<string, any>): boolean {
  return ['paragraph', 'heading', 'quote', 'callout'].includes(String(block.type))
}

function segmentsHaveContent(segments: unknown): boolean {
  if (!Array.isArray(segments)) return false
  return segments.some((node: any) => {
    if (node?.type === 'text') return Boolean(String(node.text ?? '').trim())
    if (node?.type === 'footnoteRef' || node?.type === 'break') return true
    if (node?.type === 'link') return segmentsHaveContent(node.children)
    return false
  })
}

function onMergeBackward(index: number) {
  if (index <= 0) return
  const current = blocks.value[index]
  const previous = blocks.value[index - 1]
  if (!current || !previous) return
  const next = [...blocks.value]
  if (previous.type === 'paragraph' && isTextBlock(current)) {
    const prevSegments = Array.isArray(previous.segments) ? previous.segments : []
    const currentSegments = Array.isArray(current.segments) ? current.segments : []
    const prevHasContent = segmentsHaveContent(prevSegments)
    const currentHasContent = segmentsHaveContent(currentSegments)
    if (!prevHasContent && currentHasContent) next[index - 1] = { ...previous, segments: currentSegments }
    else if (prevHasContent && currentHasContent) next[index - 1] = { ...previous, segments: [...prevSegments, ...currentSegments] }
    else if (!prevHasContent) next[index - 1] = { ...previous, segments: [textNode('')] }
    next.splice(index, 1)
    update(next)
    focusBlockControl(index - 1, 'end')
    return
  }
  next.splice(index, 1)
  update(next)
  focusBlockControl(index - 1, 'end')
}

function onTransform(index: number, kind: BlockTransformKind) {
  const block = blocks.value[index]
  if (!block) return
  const id = block.id
  let next: Record<string, any>
  if (kind.startsWith('heading-')) {
    next = { type: 'heading', level: Number(kind.split('-')[1]), segments: [textNode('')] }
  } else if (kind === 'bullet-list' || kind === 'ordered-list') {
    next = { type: 'list', ordered: kind === 'ordered-list', items: [{ segments: [textNode('')] }] }
  } else if (kind === 'quote') {
    next = { type: 'quote', segments: [textNode('')] }
  } else {
    next = { type: 'code', lang: 'text', label: 'Código', code: '' }
  }
  if (!availableTypes.value.includes(next.type)) return
  if (id) next.id = id
  collapsedKeys.delete(keyFor(block))
  replaceAt(index, next)
  focusBlockControl(index, 'start')
}

function onCreateFootnote(index: number, id: string) {
  if (!id || !availableTypes.value.includes('footnotes')) return
  const next = [...blocks.value]
  let footnoteIndex = next.findIndex((block) => block.type === 'footnotes')
  if (footnoteIndex === -1) {
    next.push({ type: 'footnotes', items: [] })
    footnoteIndex = next.length - 1
    collapsedKeys.delete(keyFor(next[footnoteIndex]!))
  }
  const footnotes = next[footnoteIndex]!
  const items = Array.isArray(footnotes.items) ? footnotes.items : []
  if (!items.some((item: { id?: string }) => item.id === id)) {
    next[footnoteIndex] = { ...footnotes, items: [...items, { id, segments: [textNode('')] }] }
  }
  update(next)
  void index
}

function outlineJump(index: number) {
  const entry = keyedBlocks.value[index]
  if (!entry) return
  collapsedKeys.delete(entry.key)
  focusBlockControl(index, 'start')
}

function startDrag(index: number, event: PointerEvent) {
  if (blocks.value[index]?.type === 'footnotes') return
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
  <div ref="root" class="space-y-3" data-blocks-editor>
    <p class="sr-only">Arrastra el asa de cada bloque o usa las flechas arriba y abajo con el asa enfocada. Pulsa Enter para crear un párrafo nuevo; Shift+Enter inserta un salto de línea.</p>
    <div class="space-y-2 border-b border-line pb-2.5">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div class="flex items-center gap-2">
          <span class="text-[13px] font-medium text-ink">Bloques <span aria-hidden="true" class="text-soft">*</span><span class="sr-only"> (obligatorio)</span></span>
          <span v-if="blocks.length" class="text-[12px] text-muted">{{ blocks.length }}</span>
        </div>
        <div class="flex flex-wrap items-center gap-1.5">
          <button v-if="blocks.length > 2" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="toggleAll">
            <UiIcon :name="allCollapsed ? 'chevron-down' : 'arrow-up'" :size="12" /> {{ allCollapsed ? 'Expandir todo' : 'Plegar todo' }}
          </button>
          <span v-if="max" class="text-[13px] text-muted">{{ blocks.length }} / {{ max }}</span>
          <button v-if="blocks.length && !full" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :aria-expanded="addOpen" @click="openPicker(endInsertIndex)">
            <UiIcon name="plus" :size="13" /> Añadir bloque
          </button>
        </div>
      </div>
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-muted">
        <span class="tabular-nums">{{ stats.words }} palabras</span>
        <span class="tabular-nums">~{{ stats.minutes }} min de lectura</span>
        <span v-if="allowed" class="basis-full">Bloques permitidos en esta sección: {{ allowedLabels }}.</span>
        <details v-if="stats.headings.length" class="min-w-0">
          <summary class="admin-outline-toggle cursor-pointer font-medium text-soft">Esquema ({{ stats.headings.length }})</summary>
          <ol class="mt-2 max-h-52 space-y-1 overflow-y-auto border border-line bg-page/35 p-2">
            <li v-for="heading in stats.headings" :key="`${heading.blockIndex}-${heading.id}`" :style="{ paddingLeft: `${(heading.level - 2) * 12}px` }">
              <button type="button" class="text-left text-[12px] text-muted underline-offset-2 hover:text-ink hover:underline" @click="outlineJump(heading.blockIndex)">
                H{{ heading.level }} · {{ heading.text }}
              </button>
            </li>
          </ol>
        </details>
      </div>
    </div>

    <div v-if="!blocks.length" class="border border-dashed border-line-strong/70 bg-page/35 p-4" :data-invalid="errorFor(prefix) ? 'true' : undefined">
      <p class="mb-2 text-[12px] text-muted">Empieza con un párrafo o selecciona otro tipo de bloque. Pulsa Enter para crear el siguiente párrafo.</p>
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :aria-expanded="addOpen" @click="openPicker(0)"><UiIcon name="plus" :size="12" /> Añadir bloque</button>
      <AdminBlockPicker v-if="addOpen" class="mt-3 text-left" data-block-picker :title="pickerTitle" :types="availableTypes" :disabled="pickerDisabled" @pick="add" @close="closePicker" />
    </div>

    <div v-else ref="container" class="space-y-2.5">
      <AdminBlockPicker
        v-if="addOpen && insertAt === 0"
        class="mb-2"
        data-block-picker
        :title="pickerTitle"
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
          :full="full"
          :block="entry.block"
          :index="index"
          :total="blocks.length"
          :footnote-ids="footnoteIds"
          :error-for="errorFor"
          :path-prefix="`${prefix}.${index}`"
          :locked="entry.block.type === 'footnotes'"
          :dragging="draggingIndex === index"
          :drop-target="overIndex === index && draggingIndex !== index"
          :collapsed="isCollapsed(entry.key, index)"
          @update:block="replaceAt(index, $event)"
          @toggle="toggleBlock(entry.key)"
          @remove="remove(index)"
          @duplicate="duplicate(index)"
          @move-up="moveBy(index, -1)"
          @move-down="moveBy(index, 1)"
          @insert-after="openPicker(index + 1)"
          @drag-start="startDrag(index, $event)"
          @split="(before, after) => onSplit(index, before, after)"
          @merge-backward="onMergeBackward(index)"
          @transform="onTransform(index, $event)"
          @create-footnote="onCreateFootnote(index, $event)"
          @open-picker="openPicker(index, true)"
        />
        <AdminBlockPicker
          v-if="addOpen && insertAt === index + 1"
          class="mt-2"
          data-block-picker
          :title="pickerTitle"
          :types="availableTypes"
          :disabled="pickerDisabled"
          @pick="add"
          @close="closePicker"
        />
      </div>
    </div>

    <div v-if="blocks.length || errorFor(prefix)" class="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
      <button v-if="blocks.length && !full" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="openPicker(endInsertIndex)"><UiIcon name="plus" :size="13" /> Añadir bloque</button>
      <span v-if="errorFor(prefix)" class="text-[12px] text-danger">{{ errorFor(prefix) }}</span>
    </div>
  </div>
</template>
