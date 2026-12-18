<script setup lang="ts">
import { inject, nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { inlineTextLength, type SectionInlineNode } from '@/data/schemas/sectionProse'
import type { InlineMark, InlineNode } from '@/data/schemas/article'
import type { BlockTransformKind } from '@/components/admin/lib/blocks'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  max?: number
  modelValue: InlineNode[]
  placeholder?: string
  allowed?: 'full' | 'text'
  footnoteIds?: string[]
  invalid?: boolean
  ariaLabel: string
  dense?: boolean
  blockType?: string
  splitOnEnter?: boolean
  showToolbarWhenFocused?: boolean
}>(), {
  modelValue: () => [],
  placeholder: 'Escribe el contenido…',
  allowed: 'full',
  footnoteIds: () => [],
  invalid: false,
  dense: false,
  blockType: undefined,
  splitOnEnter: false,
  showToolbarWhenFocused: false,
})

const emit = defineEmits<{
  'update:modelValue': [value: InlineNode[]]
  split: [before: InlineNode[], after: InlineNode[]]
  'merge-backward': []
  transform: [kind: BlockTransformKind]
  'create-footnote': [id: string]
  'open-picker': []
}>()

const editor = ref<HTMLDivElement | null>(null)
const focused = ref(false)
const isEmpty = ref(true)
const linkOpen = ref(false)
const linkValue = ref('')
const linkError = ref('')
const linkErrorId = useId()
const footnoteOpen = ref(false)
const active = ref<Record<string, boolean>>({})
let savedRange: Range | null = null
let restoringSelection = false

const markTags: Record<string, string> = {
  strong: 'strong',
  em: 'em',
  underline: 'u',
  strike: 'strike',
  code: 'code',
}

const markOrder = ['strong', 'em', 'underline', 'strike', 'code']

function sortedMarks(marks: readonly InlineMark[] | undefined): InlineMark[] {
  return [...(marks ?? [])].sort((a, b) => markOrder.indexOf(a) - markOrder.indexOf(b))
}

function canonicalize(nodes: InlineNode[]): InlineNode[] {
  if (!Array.isArray(nodes)) return []
  return nodes.map((node) => {
    if (node.type === 'text') {
      return { ...node, ...(node.marks?.length ? { marks: sortedMarks(node.marks) } : {}) }
    }
    if (node.type === 'link') {
      return {
        ...node,
        children: node.children.map((child) => child.type === 'text'
          ? { ...child, ...(child.marks?.length ? { marks: sortedMarks(child.marks) } : {}) }
          : child),
      }
    }
    return node
  })
}

function footnoteNumber(id: string): number | null {
  const index = props.footnoteIds.indexOf(id)
  return index >= 0 ? index + 1 : null
}

function footnoteLabel(id: string): string {
  return footnoteNumber(id) !== null ? `[${footnoteNumber(id)}]` : '[?]'
}

function textElement(node: Extract<InlineNode, { type: 'text' }>): Node {
  let current: Node = document.createTextNode(node.text)
  for (const mark of sortedMarks(node.marks)) {
    const wrapper = document.createElement(markTags[mark] ?? 'span')
    wrapper.appendChild(current)
    current = wrapper
  }
  return current
}

function nodeToDom(node: InlineNode): Node {
  if (node.type === 'text') return textElement(node)
  if (node.type === 'break') return document.createElement('br')
  if (node.type === 'link') {
    const anchor = document.createElement('a')
    anchor.href = node.href
    anchor.rel = 'noopener noreferrer'
    for (const child of node.children) {
      if (child.type === 'break') anchor.appendChild(document.createElement('br'))
      else anchor.appendChild(textElement(child))
    }
    return anchor
  }
  const sup = document.createElement('sup')
  sup.dataset.footnoteId = node.id
  sup.contentEditable = 'false'
  sup.textContent = footnoteLabel(node.id)
  sup.title = footnoteNumber(node.id) ? `Nota al pie ${footnoteNumber(node.id)}` : 'Nota al pie'
  return sup
}

function render(nodes: InlineNode[]) {
  const element = editor.value
  if (!element) return
  element.textContent = ''
  if (Array.isArray(nodes)) {
    for (const node of nodes) {
      if (!node || typeof node !== 'object') continue
      element.appendChild(nodeToDom(node))
    }
  }
  isEmpty.value = !element.textContent?.trim() && !element.querySelector('sup')
}

function marksFromAncestors(node: Node, stop: Node): InlineMark[] {
  const marks: InlineMark[] = []
  let current: Node | null = node.parentNode
  while (current && current !== stop) {
    const tag = current.nodeName
    if (tag === 'STRONG' || tag === 'B') marks.push('strong')
    else if (tag === 'EM' || tag === 'I') marks.push('em')
    else if (tag === 'U') marks.push('underline')
    else if (tag === 'STRIKE' || tag === 'S') marks.push('strike')
    else if (tag === 'CODE') marks.push('code')
    current = current.parentNode
  }
  return marks
}

function serializeChildren(parent: Node, stop: Node): InlineNode[] {
  const nodes: InlineNode[] = []
  for (const child of Array.from(parent.childNodes)) {
    if (child.nodeType === Node.TEXT_NODE) {
      const text = child.textContent ?? ''
      if (!text) continue
      const marks = marksFromAncestors(child, stop)
      const last = nodes.at(-1)
      if (last?.type === 'text' && JSON.stringify(last.marks ?? []) === JSON.stringify(marks)) {
        last.text += text
      } else {
        nodes.push({ type: 'text', text, ...(marks.length ? { marks } : {}) })
      }
      continue
    }
    if (child.nodeType !== Node.ELEMENT_NODE) continue
    const element = child as HTMLElement
    if (element.tagName === 'BR') {
      nodes.push({ type: 'break' })
      continue
    }
    if (element.tagName === 'SUP' && element.dataset.footnoteId) {
      nodes.push({ type: 'footnoteRef', id: element.dataset.footnoteId })
      continue
    }
    if (element.tagName === 'A') {
      const href = element.getAttribute('href') ?? ''
      const children = serializeChildren(element, stop).filter(
        (node): node is Extract<InlineNode, { type: 'text' | 'break' }> => node.type === 'text' || node.type === 'break',
      )
      if (children.length) nodes.push({ type: 'link', href, children })
      continue
    }
    if ((element.tagName === 'DIV' || element.tagName === 'P') && nodes.length) {
      nodes.push({ type: 'break' })
    }
    nodes.push(...serializeChildren(element, stop))
  }
  return nodes
}

function serialize(): InlineNode[] {
  const element = editor.value
  if (!element) return []
  // Browsers leave a placeholder <br> after the last character is deleted.
  const nodes = serializeChildren(element, element)
  return nodes.every(node => node.type === 'break') ? [] : nodes
}

function sameNodes(a: InlineNode[], b: InlineNode[]): boolean {
  return JSON.stringify(canonicalize(a)) === JSON.stringify(canonicalize(b))
}

let emitTimer: number | undefined
function emitChange() {
  // A section can be switched, collapsed or saved before a debounced update fires.
  if (props.max || sectionProse) {
    flush()
    return
  }
  window.clearTimeout(emitTimer)
  emitTimer = window.setTimeout(() => {
    flush()
  }, 40)
}

function flush() {
  window.clearTimeout(emitTimer)
  const nodes = canonicalize(serialize())
  isEmpty.value = nodes.length === 0
  if (sameNodes(nodes, props.modelValue)) return
  emit('update:modelValue', nodes)
}

function onInput() {
  emitChange()
}

function selectionInside(): boolean {
  const selection = window.getSelection()
  if (!selection || !selection.rangeCount || !editor.value) return false
  return editor.value.contains(selection.getRangeAt(0).commonAncestorContainer)
}

function caretAtStart(range: Range, element: HTMLElement): boolean {
  const before = document.createRange()
  before.selectNodeContents(element)
  before.setEnd(range.startContainer, range.startOffset)
  return before.toString().length === 0
}

function splitAtCaret() {
  const element = editor.value
  const selection = window.getSelection()
  if (!element || !selection || !selection.rangeCount) return
  const range = selection.getRangeAt(0)
  if (!element.contains(range.commonAncestorContainer)) return
  if (!range.collapsed) range.deleteContents()
  const afterRange = document.createRange()
  afterRange.setStart(range.endContainer, range.endOffset)
  afterRange.setEnd(element, element.childNodes.length)
  const fragment = afterRange.extractContents()
  const before = canonicalize(serializeChildren(element, element))
  const container = document.createElement('div')
  container.appendChild(fragment)
  const after = canonicalize(serializeChildren(container, container))
  isEmpty.value = !element.textContent?.trim() && !element.querySelector('sup')
  window.clearTimeout(emitTimer)
  emit('split', before, after)
}

const sectionProse = inject<boolean>('sectionProse', false)
function detectMarkdown(): BlockTransformKind | null {
  if (!props.blockType) return null
  const element = editor.value
  if (!element) return null
  const text = (element.textContent ?? '').trim()
  if (!text) return null
  if (props.blockType !== 'paragraph') return null
  if (!sectionProse && /^#{1,3}$/.test(text)) {
    const level = Math.min(text.length + 1, 4)
    return `heading-${level}` as BlockTransformKind
  }
  if (/^[-*]$/.test(text)) return 'bullet-list'
  if (text === '1.') return 'ordered-list'
  if (text === '>') return 'quote'
  if (!sectionProse && text === '```') return 'code'
  return null
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    if (event.shiftKey || !props.splitOnEnter) {
      event.preventDefault()
      document.execCommand('insertLineBreak')
      emitChange()
      return
    }
    event.preventDefault()
    splitAtCaret()
    return
  }
  if (event.key === 'Backspace' && props.splitOnEnter && selectionInside()) {
    const selection = window.getSelection()
    if (!selection || !selection.rangeCount) return
    const range = selection.getRangeAt(0)
    if (range.collapsed && !(editor.value?.textContent ?? '').trim() && !editor.value?.querySelector('sup')) {
      event.preventDefault()
      emit('merge-backward')
      return
    }
  }
  if (event.key === ' ' && props.blockType && selectionInside()) {
    const kind = detectMarkdown()
    if (kind) {
      event.preventDefault()
      emit('transform', kind)
      return
    }
  }
  if (event.key === '/' && props.blockType === 'paragraph' && props.allowed === 'full' && selectionInside()) {
    const selection = window.getSelection()
    if (selection?.rangeCount) {
      const range = selection.getRangeAt(0)
      if (range.collapsed && !(editor.value?.textContent ?? '').trim() && caretAtStart(range, editor.value!)) {
        event.preventDefault()
        saveSelection()
        emit('open-picker')
      }
    }
  }
}

function onPaste(event: ClipboardEvent) {
  event.preventDefault()
  const text = event.clipboardData?.getData('text/plain') ?? ''
  if (!text) return
  document.execCommand('insertText', false, text)
  emitChange()
}

function saveSelection() {
  const selection = window.getSelection()
  if (!selection || !selection.rangeCount || !editor.value) return
  const range = selection.getRangeAt(0)
  if (!editor.value.contains(range.commonAncestorContainer)) return
  savedRange = range.cloneRange()
}

function restoreSelection() {
  if (!savedRange) return
  const selection = window.getSelection()
  if (!selection) return
  selection.removeAllRanges()
  selection.addRange(savedRange)
}

function focusEditor() {
  if (!editor.value) return
  restoringSelection = true
  editor.value.focus({ preventScroll: true })
  restoringSelection = false
}

function runCommand(command: string) {
  focusEditor()
  restoreSelection()
  document.execCommand(command, false)
  saveSelection()
  emitChange()
  refreshActive()
}

function wrapCode() {
  const selection = window.getSelection()
  if (!selection || !selection.rangeCount || !selectionInside()) return
  const range = selection.getRangeAt(0)
  if (range.collapsed) return
  const ancestor = range.commonAncestorContainer
  const existing = (ancestor.nodeType === Node.ELEMENT_NODE ? ancestor as HTMLElement : ancestor.parentElement)?.closest('code')
  if (existing) {
    existing.replaceWith(...Array.from(existing.childNodes))
    emitChange()
    return
  }
  const code = document.createElement('code')
  code.appendChild(range.extractContents())
  range.insertNode(code)
  const next = document.createRange()
  next.selectNodeContents(code)
  selection.removeAllRanges()
  selection.addRange(next)
  emitChange()
}

function openLink() {
  saveSelection()
  linkOpen.value = true
  footnoteOpen.value = false
  linkValue.value = ''
  linkError.value = ''
  if (savedRange && !savedRange.collapsed) {
    const anchor = (savedRange.commonAncestorContainer.nodeType === Node.ELEMENT_NODE
      ? savedRange.commonAncestorContainer as HTMLElement
      : savedRange.commonAncestorContainer.parentElement)?.closest('a')
    if (anchor) linkValue.value = anchor.getAttribute('href') ?? ''
  }
}

function validHref(value: string): boolean {
  return /^(https:\/\/[^\s]+|\/(?!\/)[^\s]*|#[a-z0-9]+(?:-[a-z0-9]+)*|mailto:[^\s@]+@[^\s@]+\.[^\s@]+)$/.test(value)
}

function applyLink() {
  const href = linkValue.value.trim()
  if (!validHref(href)) {
    linkError.value = 'Usa https://…, /ruta, #ancla o mailto:…'
    return
  }
  focusEditor()
  restoreSelection()
  const selection = window.getSelection()
  if (!selection || !selection.rangeCount || !selectionInside()) return
  let range = selection.getRangeAt(0)
  const container = range.commonAncestorContainer
  const existing = (container.nodeType === Node.ELEMENT_NODE ? container as HTMLElement : container.parentElement)?.closest('a')
  if (existing) {
    existing.setAttribute('href', href)
  } else {
    if (range.collapsed) {
      const anchor = document.createElement('a')
      anchor.href = href
      anchor.textContent = href
      range.insertNode(anchor)
    } else {
      const anchor = document.createElement('a')
      anchor.href = href
      anchor.appendChild(range.extractContents())
      range.insertNode(anchor)
      range = document.createRange()
      range.selectNodeContents(anchor)
      selection.removeAllRanges()
      selection.addRange(range)
    }
  }
  saveSelection()
  linkOpen.value = false
  emitChange()
}

function insertFootnote(id: string) {
  if (!id) return
  focusEditor()
  restoreSelection()
  const selection = window.getSelection()
  if (!selection || !selection.rangeCount || !selectionInside()) return
  const range = selection.getRangeAt(0)
  range.deleteContents()
  const sup = document.createElement('sup')
  sup.dataset.footnoteId = id
  sup.contentEditable = 'false'
  sup.textContent = footnoteLabel(id)
  sup.title = 'Nota al pie'
  range.insertNode(sup)
  const space = document.createTextNode('\u00a0')
  sup.after(space)
  const next = document.createRange()
  next.setStartAfter(space)
  next.collapse(true)
  selection.removeAllRanges()
  selection.addRange(next)
  saveSelection()
  footnoteOpen.value = false
  emitChange()
}

function createFootnote() {
  const used = new Set(props.footnoteIds)
  let sequence = used.size + 1
  while (used.has(`nota-${sequence}`)) sequence++
  const id = `nota-${sequence}`
  emit('create-footnote', id)
  insertFootnote(id)
}

function clearActive() {
  active.value = {
    strong: false,
    em: false,
    underline: false,
    strike: false,
  }
}

function refreshActive() {
  if (!focused.value || !selectionInside()) {
    clearActive()
    return
  }
  active.value = {
    strong: document.queryCommandState('bold'),
    em: document.queryCommandState('italic'),
    underline: document.queryCommandState('underline'),
    strike: document.queryCommandState('strikeThrough'),
  }
}

function onSelectionChange() {
  if (!focused.value || !selectionInside()) {
    clearActive()
    return
  }
  saveSelection()
  refreshActive()
}

function onFocus() {
  focused.value = true
  document.addEventListener('selectionchange', onSelectionChange)
  if (!restoringSelection) saveSelection()
  window.requestAnimationFrame(refreshActive)
}

function onBlur() {
  document.removeEventListener('selectionchange', onSelectionChange)
  focused.value = false
  clearActive()
  flush()
}

onMounted(async () => {
  render(props.modelValue)
})

onBeforeUnmount(() => {
  document.removeEventListener('selectionchange', onSelectionChange)
  window.clearTimeout(emitTimer)
})

watch(() => props.modelValue, (value) => {
  if (sameNodes(serialize(), value)) return
  nextTick(() => render(value))
}, { deep: true })

watch(() => props.footnoteIds, () => {
  const element = editor.value
  if (!element) return
  element.querySelectorAll<HTMLElement>('sup[data-footnote-id]').forEach((sup) => {
    const id = sup.dataset.footnoteId ?? ''
    sup.textContent = footnoteLabel(id)
    const number = footnoteNumber(id)
    sup.title = number ? `Nota al pie ${number}` : 'Nota al pie'
  })
})
</script>

<template>
  <div :class="{ 'context-toolbar': showToolbarWhenFocused }">
    <div v-if="allowed === 'full'" class="admin-richtext-toolbar" role="group" aria-label="Formato del texto">
      <button type="button" :aria-pressed="active.strong" aria-label="Negrita" title="Negrita (Ctrl+B)" @mousedown.prevent @click="runCommand('bold')"><strong>B</strong></button>
      <button type="button" :aria-pressed="active.em" aria-label="Cursiva" title="Cursiva (Ctrl+I)" @mousedown.prevent @click="runCommand('italic')"><em>I</em></button>
      <button type="button" :aria-pressed="active.underline" aria-label="Subrayado" title="Subrayado (Ctrl+U)" @mousedown.prevent @click="runCommand('underline')"><span class="underline">U</span></button>
      <button type="button" :aria-pressed="active.strike" aria-label="Tachado" title="Tachado" @mousedown.prevent @click="runCommand('strikeThrough')"><span class="line-through">S</span></button>
      <button type="button" aria-label="Código en línea" title="Código en línea" @mousedown.prevent @click="wrapCode()"><UiIcon name="code" :size="13" /></button>
      <span class="mx-1 h-4 w-px bg-line" aria-hidden="true" />
      <button type="button" aria-label="Añadir enlace" title="Añadir enlace" @mousedown.prevent @click="openLink"><UiIcon name="link" :size="13" /></button>
      <button v-if="!sectionProse && (footnoteIds.length || blockType)" type="button" aria-label="Añadir nota al pie" title="Nota al pie" @mousedown.prevent @click="saveSelection(); footnoteOpen = !footnoteOpen; linkOpen = false"><UiIcon name="message-square" :size="13" /></button>
    </div>
    <div v-if="linkOpen" class="border border-line border-b-0 bg-panel px-2 py-1.5">
      <div class="flex flex-wrap items-center gap-1.5">
        <input v-model="linkValue" class="admin-control min-w-0 flex-1 text-[12px]" placeholder="https://…, /ruta, #ancla o mailto:…" aria-label="URL del enlace" :aria-invalid="linkError ? 'true' : undefined" :aria-describedby="linkError ? linkErrorId : undefined" @keydown.enter.prevent="applyLink" @keydown.esc.prevent="linkOpen = false" />
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="applyLink">Aplicar</button>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="linkOpen = false">Cancelar</button>
      </div>
      <p v-if="linkError" :id="linkErrorId" class="mt-1 text-[12px] text-danger" role="alert">{{ linkError }}</p>
    </div>
    <div v-if="footnoteOpen" class="border border-line border-b-0 bg-panel px-2 py-1.5">
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Insertar nota</span>
        <button v-for="(id, index) in footnoteIds" :key="id" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="insertFootnote(id)">Nota {{ index + 1 }}</button>
        <button v-if="blockType" type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="createFootnote"><UiIcon name="plus" :size="12" /> Nueva nota</button>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="footnoteOpen = false">Cerrar</button>
      </div>
      <p v-if="!footnoteIds.length && blockType" class="mt-1 text-[12px] text-muted">Se creará la definición al final del artículo.</p>
    </div>
    <div
      ref="editor"
      class="admin-richtext"
      :class="[allowed === 'text' ? 'admin-richtext--single' : '', dense ? 'admin-richtext--dense' : '']"
      :data-invalid="invalid ? 'true' : undefined"
      :aria-invalid="invalid ? 'true' : undefined"
      :data-empty="isEmpty ? 'true' : 'false'"
      :data-placeholder="placeholder"
      contenteditable="true"
      role="textbox"
      aria-multiline="true"
      :aria-label="ariaLabel"
      spellcheck="true"
      @input="onInput"
      @keydown="onKeydown"
      @paste="onPaste"
      @focus="onFocus"
      @blur="onBlur"
      @drop.prevent
    />
    <p v-if="max" class="mt-1 text-right text-[12px] tabular-nums text-muted" :class="{ 'text-danger': invalid }">{{ inlineTextLength(modelValue as SectionInlineNode[]) }} / {{ max }}</p>
  </div>
</template>

<style scoped>
.context-toolbar:not(:focus-within) > .admin-richtext-toolbar { display: none; }
.context-toolbar:not(:focus-within) > .admin-richtext { border-top: 1px solid var(--c-line); }
</style>
