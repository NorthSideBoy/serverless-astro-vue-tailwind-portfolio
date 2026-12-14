<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import type { InlineMark, InlineNode } from '@/data/schemas/article'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  modelValue: InlineNode[]
  placeholder?: string
  allowed?: 'full' | 'text'
  footnoteIds?: string[]
  invalid?: boolean
  ariaLabel: string
  dense?: boolean
}>(), {
  modelValue: () => [],
  placeholder: 'Escribe el contenido…',
  allowed: 'full',
  footnoteIds: () => [],
  invalid: false,
  dense: false,
})

const emit = defineEmits<{ 'update:modelValue': [value: InlineNode[]] }>()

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
  sup.textContent = `[^${node.id}]`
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

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter') {
    event.preventDefault()
    document.execCommand('insertLineBreak')
    emitChange()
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
  editor.value?.focus()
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
  if (!selection || !selection.rangeCount) return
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
  if (!selection || !selection.rangeCount) return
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
  linkOpen.value = false
  emitChange()
}

function insertFootnote(id: string) {
  if (!id) return
  focusEditor()
  restoreSelection()
  const selection = window.getSelection()
  if (!selection || !selection.rangeCount) return
  const range = selection.getRangeAt(0)
  range.deleteContents()
  const sup = document.createElement('sup')
  sup.dataset.footnoteId = id
  sup.contentEditable = 'false'
  sup.textContent = `[^${id}]`
  range.insertNode(sup)
  const space = document.createTextNode('\u00a0')
  sup.after(space)
  const next = document.createRange()
  next.setStartAfter(space)
  next.collapse(true)
  selection.removeAllRanges()
  selection.addRange(next)
  footnoteOpen.value = false
  emitChange()
}

function clearActive() {
  active.value = {
    strong: false,
    em: false,
    underline: false,
    strike: false,
  }
}

function selectionInsideEditor(): boolean {
  const selection = window.getSelection()
  if (!selection || !selection.rangeCount || !editor.value) return false
  return editor.value.contains(selection.getRangeAt(0).commonAncestorContainer)
}

function refreshActive() {
  if (!focused.value || !selectionInsideEditor()) {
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
  if (!focused.value || !selectionInsideEditor()) {
    clearActive()
    return
  }
  saveSelection()
  refreshActive()
}

function onFocus() {
  focused.value = true
  saveSelection()
  window.requestAnimationFrame(refreshActive)
}

onMounted(async () => {
  render(props.modelValue)
  document.addEventListener('selectionchange', onSelectionChange)
})

onBeforeUnmount(() => {
  document.removeEventListener('selectionchange', onSelectionChange)
  window.clearTimeout(emitTimer)
})

watch(() => props.modelValue, (value) => {
  if (sameNodes(serialize(), value)) return
  nextTick(() => render(value))
}, { deep: true })
</script>

<template>
  <div>
    <div v-if="allowed === 'full'" class="admin-richtext-toolbar" role="toolbar" aria-label="Formato del texto">
      <button type="button" :aria-pressed="active.strong" aria-label="Negrita" title="Negrita" @mousedown.prevent @click="runCommand('bold')"><strong>B</strong></button>
      <button type="button" :aria-pressed="active.em" aria-label="Cursiva" title="Cursiva" @mousedown.prevent @click="runCommand('italic')"><em>I</em></button>
      <button type="button" :aria-pressed="active.underline" aria-label="Subrayado" title="Subrayado" @mousedown.prevent @click="runCommand('underline')"><span class="underline">U</span></button>
      <button type="button" :aria-pressed="active.strike" aria-label="Tachado" title="Tachado" @mousedown.prevent @click="runCommand('strikeThrough')"><span class="line-through">S</span></button>
      <button type="button" aria-label="Código en línea" title="Código en línea" @mousedown.prevent @click="wrapCode()"><UiIcon name="code" :size="13" /></button>
      <span class="mx-1 h-4 w-px bg-line" aria-hidden="true" />
      <button type="button" aria-label="Añadir enlace" title="Añadir enlace" @mousedown.prevent @click="openLink"><UiIcon name="link" :size="13" /></button>
      <button v-if="footnoteIds.length" type="button" aria-label="Añadir nota al pie" title="Nota al pie" @mousedown.prevent @click="saveSelection(); footnoteOpen = !footnoteOpen"><UiIcon name="message-square" :size="13" /></button>
    </div>
    <div v-if="linkOpen" class="border border-line border-b-0 bg-panel px-2 py-1.5">
      <div class="flex flex-wrap items-center gap-1.5">
        <input v-model="linkValue" class="admin-control min-w-0 flex-1 text-[12px]" placeholder="https://…, /ruta, #ancla o mailto:…" aria-label="URL del enlace" :aria-invalid="linkError ? 'true' : undefined" :aria-describedby="linkError ? linkErrorId : undefined" @keydown.enter.prevent="applyLink" />
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" @click="applyLink">Aplicar</button>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="linkOpen = false">Cancelar</button>
      </div>
      <p v-if="linkError" :id="linkErrorId" class="mt-1 text-[12px] text-danger" role="alert">{{ linkError }}</p>
    </div>
    <div v-if="footnoteOpen" class="border border-line border-b-0 bg-panel px-2 py-1.5">
      <div class="flex flex-wrap items-center gap-1.5">
        <span class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">Insertar nota</span>
        <button v-for="id in footnoteIds" :key="id" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="insertFootnote(id)">{{ id }}</button>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="footnoteOpen = false">Cerrar</button>
      </div>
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
      @blur="focused = false; clearActive(); flush()"
      @drop.prevent
    />
  </div>
</template>
