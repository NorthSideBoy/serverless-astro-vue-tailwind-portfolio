<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import type { InlineNode } from '@/data/schemas/article'
import { blockMeta, type BlockTransformKind } from '@/components/admin/lib/blocks'
import { slugify } from '@/components/admin/lib/factories'
import { clonePlain } from '@/components/admin/lib/shared'
import { effectiveAspectValue, frameAspectStyle } from '@/data/imageAspect'
import { isImageFit, type ImageFit } from '@/data/imageFit'
import { imagePreviewLabel } from '@/components/admin/lib/imageLabels'
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import AdminSelect from './AdminSelect.vue'
import AdminToggle from './AdminToggle.vue'
import AdminInlineEditor from './AdminInlineEditor.vue'
import AdminMediaField from './AdminMediaField.vue'
import AdminAspectField from './AdminAspectField.vue'
import AdminListItemsEditor from './AdminListItemsEditor.vue'
import AdminTableEditor from './AdminTableEditor.vue'
import AdminGalleryEditor from './AdminGalleryEditor.vue'
import AdminDetailBlock from '../editors/AdminDetailBlock.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { vAdminMenu } from '../adminMenu'

const props = withDefaults(defineProps<{
  block: Record<string, any>
  index: number
  total: number
  footnoteIds: string[]
  full?: boolean
  errorFor: (path: string) => string
  pathPrefix: string
  locked?: boolean
  dragging?: boolean
  dropTarget?: boolean
  collapsed?: boolean
}>(), {
  locked: false,
  dragging: false,
  dropTarget: false,
  collapsed: false,
})

const emit = defineEmits<{
  remove: []
  duplicate: []
  'move-up': []
  'move-down': []
  'insert-after': []
  'drag-start': [event: PointerEvent]
  toggle: []
  split: [before: InlineNode[], after: InlineNode[]]
  'merge-backward': []
  transform: [kind: BlockTransformKind]
  'create-footnote': [id: string]
  'open-picker': []
  'update:block': [block: Record<string, any>]
}>()
const draftBlock = reactive<Record<string, any>>(clonePlain(props.block))

function snapshotBlock(): Record<string, any> {
  return JSON.parse(JSON.stringify(draftBlock)) as Record<string, any>
}

function applyBlockUpdate(next: Record<string, any>) {
  for (const key of Object.keys(draftBlock)) delete draftBlock[key]
  Object.assign(draftBlock, next)
}

watch(draftBlock, () => {
  emit('update:block', snapshotBlock())
}, { deep: true })

watch(() => props.block, (next) => {
  if (!next || JSON.stringify(next) === JSON.stringify(draftBlock)) return
  applyBlockUpdate(next)
}, { deep: true })

const menu = ref<HTMLDetailsElement | null>(null)
const meta = computed(() => blockMeta[draftBlock.type as keyof typeof blockMeta] ?? blockMeta.paragraph)
const blockId = computed(() => String(draftBlock.id ?? ''))

function plainText(segments: unknown): string {
  if (!Array.isArray(segments)) return ''
  return segments.map((node: any) => {
    if (node?.type === 'text') return String(node.text ?? '')
    if (node?.type === 'footnoteRef') {
      const number = props.footnoteIds.indexOf(String(node.id ?? ''))
      return number >= 0 ? `[^${number + 1}]` : '[^?]'
    }
    if (node?.type === 'link') return plainText(node.children)
    return ''
  }).join('')
}

function segmentText(segments: unknown): string {
  return plainText(segments).trim()
}

const summary = computed(() => {
  const block = draftBlock
  if (Array.isArray(block.segments)) return segmentText(block.segments) || 'Sin texto'
  if (block.type === 'list' && Array.isArray(block.items)) return segmentText(block.items[0]?.segments) || `${block.items.length} elementos`
  if (block.type === 'code') return String(block.code ?? '').split('\n').find((line: string) => line.trim()) ?? 'Código vacío'
  if (block.type === 'image') return String(block.alt ?? '') || String(block.src ?? '').split('/').pop() || 'Imagen sin fuente'
  if (block.type === 'gallery') return `${Array.isArray(block.items) ? block.items.length : 0} imágenes`
  if (block.type === 'file') return String(block.label ?? '') || String(block.src ?? '').split('/').pop() || 'Archivo'
  if (block.type === 'embed') return String(block.title ?? '') || String(block.url ?? '') || 'Incrustado'
  if (block.type === 'table') return String(block.caption ?? '') || 'Tabla'
  if (block.type === 'divider') return 'Separador visual'
  if (block.type === 'footnotes') return `${Array.isArray(block.items) ? block.items.length : 0} notas`
  return ''
})

const headingOptions = [
  { value: '2', label: 'H2 · Sección' },
  { value: '3', label: 'H3 · Subsección' },
  { value: '4', label: 'H4 · Detalle' },
]
const toneOptions = [
  { value: 'note', label: 'Nota' },
  { value: 'tip', label: 'Consejo' },
  { value: 'warning', label: 'Advertencia' },
  { value: 'important', label: 'Importante' },
]
const providerOptions = [
  { value: 'youtube', label: 'YouTube' },
  { value: 'vimeo', label: 'Vimeo' },
  { value: 'codepen', label: 'CodePen' },
  { value: 'codesandbox', label: 'CodeSandbox' },
]
const aspectOptions = [
  { value: '', label: 'Automática' },
  { value: '16/9', label: '16 / 9' },
  { value: '4/3', label: '4 / 3' },
  { value: '1/1', label: '1 / 1' },
]
const imageDisplayOptions = [
  { value: 'column', label: 'Columna' },
  { value: 'wide', label: 'Ancho completo' },
]

const citeOpen = computed(() => Boolean(draftBlock.cite && typeof draftBlock.cite === 'object' && !Array.isArray(draftBlock.cite)))
const imagePreviewRatio = computed(() => frameAspectStyle(draftBlock)?.aspectRatio)
const imageFit = computed<ImageFit>(() => (isImageFit(draftBlock.fit) ? draftBlock.fit : 'cover'))
const imageRatio = computed(() => {
  const width = Number(draftBlock.width)
  const height = Number(draftBlock.height)
  return width > 0 && height > 0 ? width / height : undefined
})
const imagePreviewBadge = computed(() => {
  if (!draftBlock.src) return ''
  return imagePreviewLabel({
    aspect: draftBlock.aspect,
    width: draftBlock.width,
    height: draftBlock.height,
    fit: imageFit.value,
    fallbackAspect: 'original',
  })
})
const listItems = computed(() => Array.isArray(draftBlock.items) ? draftBlock.items : [])
const footnoteItems = computed(() => Array.isArray(draftBlock.items) ? draftBlock.items : [])
const hrefOpen = computed(() => draftBlock.href !== undefined)
const imageAltOpen = ref(false)
const imageAltVisible = computed(() =>
  Boolean(String(draftBlock.alt ?? '').trim())
  || imageAltOpen.value
  || Boolean(props.errorFor(`${props.pathPrefix}.alt`)),
)
const hasAddableImageDetails = computed(() => draftBlock.type === 'image' && (
  !imageAltVisible.value
  || draftBlock.caption === undefined
  || draftBlock.credit === undefined
  || draftBlock.href === undefined
))
const hasImageDetails = computed(() => draftBlock.type === 'image' && (
  imageAltVisible.value
  || draftBlock.caption !== undefined
  || draftBlock.credit !== undefined
  || draftBlock.href !== undefined
))

watch(() => draftBlock.type, () => { imageAltOpen.value = false })

function addImageAlt() {
  imageAltOpen.value = true
  if (draftBlock.alt === undefined) draftBlock.alt = ''
}

function onImageAlt(value: string | number) {
  imageAltOpen.value = true
  draftBlock.alt = String(value)
}

function addImageField(key: 'caption' | 'credit') {
  draftBlock[key] = ''
}

function removeImageField(key: 'caption' | 'credit') {
  delete draftBlock[key]
}

const reservedAnchors = new Set([
  'main', 'top', 'mobile-menu', 'home', 'contact', 'blog', 'projects', 'stack',
  'experience', 'education', 'certifications', 'reviews', 'services', 'skills',
  'testimonials', 'site-header', 'site-footer',
])
const idEdited = ref(Boolean(draftBlock.type === 'heading' && draftBlock.id))
const headingText = computed(() => draftBlock.type === 'heading' ? segmentText(draftBlock.segments) : '')

watch(headingText, (text) => {
  if (draftBlock.type !== 'heading' || idEdited.value) return
  const suggestion = slugify(text).slice(0, 80).replace(/-+$/g, '')
  draftBlock.id = suggestion && !reservedAnchors.has(suggestion) && !suggestion.startsWith('fn-')
    ? suggestion
    : undefined
})

watch(() => draftBlock.type, (type) => {
  idEdited.value = Boolean(type === 'heading' && draftBlock.id)
})

function onAnchorInput(value: string) {
  const trimmed = value.trim()
  if (!trimmed) {
    idEdited.value = false
    const suggestion = slugify(headingText.value).slice(0, 80).replace(/-+$/g, '')
    draftBlock.id = suggestion && !reservedAnchors.has(suggestion) ? suggestion : undefined
    return
  }
  idEdited.value = true
  draftBlock.id = String(value)
}

function closeMenu() {
  if (!menu.value?.open) return
  menu.value.open = false
  menu.value.querySelector('summary')?.focus()
}

function leaveMenu(event: FocusEvent) {
  if (menu.value && !menu.value.contains(event.relatedTarget as Node | null)) menu.value.open = false
}

function onMenuAction(action: 'move-up' | 'move-down' | 'insert-after' | 'duplicate' | 'remove') {
  closeMenu()
  if (action === 'move-up') emit('move-up')
  else if (action === 'move-down') emit('move-down')
  else if (action === 'insert-after') emit('insert-after')
  else if (action === 'duplicate') emit('duplicate')
  else emit('remove')
}

function addCite() {
  draftBlock.cite = { text: '' }
}
function removeCite() {
  delete draftBlock.cite
}
function onImageUploaded(size: { width: number; height: number }) {
  const hadAspect = Boolean(draftBlock.aspect)
  draftBlock.width = size.width
  draftBlock.height = size.height
  if (!hadAspect) {
    draftBlock.aspect = effectiveAspectValue(undefined, size.width, size.height, 'original')
  }
}
function addHref() {
  draftBlock.href = ''
}

function addFootnote() {
  if (!Array.isArray(draftBlock.items)) draftBlock.items = []
  const ids = new Set(draftBlock.items.map((item: { id?: string }) => item.id))
  let sequence = draftBlock.items.length + 1
  while (ids.has(`nota-${sequence}`)) sequence++
  draftBlock.items.push({ id: `nota-${sequence}`, segments: [{ type: 'text', text: '' }] })
}
function removeFootnote(index: number) {
  if (!Array.isArray(draftBlock.items) || draftBlock.items.length <= 1) return
  draftBlock.items.splice(index, 1)
}

function onHandlePointerDown(event: PointerEvent) {
  if (props.locked) return
  emit('drag-start', event)
}

function onHandleKeydown(event: KeyboardEvent) {
  if (props.locked) return
  if (event.key === 'ArrowUp') {
    event.preventDefault()
    emit('move-up')
  } else if (event.key === 'ArrowDown') {
    event.preventDefault()
    emit('move-down')
  }
}

function onSplit(before: InlineNode[], after: InlineNode[]) {
  emit('split', before, after)
}

function onTransform(kind: BlockTransformKind) {
  emit('transform', kind)
}
</script>

<template>
  <article
    class="admin-subpanel admin-draftBlock"
    :data-draftBlock-type="draftBlock.type"
    :data-invalid="errorFor(pathPrefix) ? 'true' : undefined"
    :data-dragging="dragging ? 'true' : undefined"
    :data-drop-target="dropTarget ? 'true' : undefined"
  >
    <header class="admin-inset-band flex flex-wrap items-center gap-1.5 border-b border-line px-2.5 py-1.5">
      <button
        type="button"
        class="admin-drag-handle admin-icon-btn shrink-0"
        :disabled="locked"
        :aria-label="locked ? 'Las notas al pie permanecen al final' : `Reordenar ${meta.label} ${index + 1}`"
        :title="locked ? 'Las notas al pie permanecen al final' : 'Arrastra o usa las flechas arriba y abajo'"
        aria-keyshortcuts="ArrowUp ArrowDown"
        @pointerdown.prevent="onHandlePointerDown"
        @keydown="onHandleKeydown"
      >
        <UiIcon name="grip-vertical" :size="14" />
      </button>
      <button type="button" data-draftBlock-toggle class="admin-icon-btn shrink-0" :aria-expanded="!collapsed" :aria-label="collapsed ? 'Expandir bloque' : 'Plegar bloque'" @click="emit('toggle')">
        <UiIcon :name="collapsed ? 'chevron-right' : 'chevron-down'" :size="14" />
      </button>
      <UiIcon :name="meta.icon" :size="14" class="ml-1 shrink-0 text-soft" />
      <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{{ String(index + 1).padStart(2, '0') }}</span>
      <span class="shrink-0 text-[12.5px] font-semibold text-ink">{{ meta.label }}</span>
      <span v-if="blockId" class="border border-line px-1.5 py-0.5 font-mono text-[11px] text-muted">#{{ blockId }}</span>
      <span v-if="locked" class="font-mono text-[11px] uppercase tracking-[0.06em] text-muted">Al final</span>
      <span v-if="collapsed" class="min-w-0 flex-1 truncate text-[12px] text-muted">{{ summary }}</span>
      <span v-else class="flex-1" />
      <details ref="menu" v-admin-menu class="relative shrink-0" @keydown.esc.prevent="closeMenu" @focusout="leaveMenu">
        <summary class="admin-icon-btn list-none" aria-label="Acciones del bloque" title="Acciones del bloque">
          <UiIcon name="ellipsis" :size="15" />
        </summary>
        <div class="admin-document-menu z-30" @click="closeMenu">
          <button type="button" :disabled="index === 0 || locked" @click.stop="onMenuAction('move-up')">
            <UiIcon name="arrow-up" :size="14" /> Mover bloque arriba
          </button>
          <button type="button" :disabled="index === total - 1 || locked" @click.stop="onMenuAction('move-down')">
            <UiIcon name="arrow-down" :size="14" /> Mover bloque abajo
          </button>
          <button v-if="!locked && !full" type="button" @click.stop="onMenuAction('insert-after')">
            <UiIcon name="plus" :size="14" /> Insertar bloque después
          </button>
          <button v-if="!locked && !full" type="button" @click.stop="onMenuAction('duplicate')">
            <UiIcon name="copy" :size="14" /> Duplicar bloque
          </button>
          <button
            type="button"
            class="text-danger"
            :disabled="locked"
            :title="locked ? 'Las notas al pie permanecen al final. Elimina primero sus referencias en el texto.' : undefined"
            @click.stop="onMenuAction('remove')"
          >
            <UiIcon name="trash" :size="14" /> {{ locked ? 'Eliminar bloque (bloqueado)' : 'Eliminar bloque' }}
          </button>
        </div>
      </details>
    </header>

    <div v-show="!collapsed" class="space-y-3 p-3.5">
      <div v-if="draftBlock.type === 'heading'" class="admin-with-type">
        <AdminField class="admin-field-select" label="Nivel" required>
          <AdminSelect :model-value="String(draftBlock.level ?? 2)" :options="headingOptions" @update:model-value="draftBlock.level = Number($event)" />
        </AdminField>
        <AdminField label="Ancla del encabezado" optional :error="errorFor(`${pathPrefix}.id`)" hint="Se genera desde el texto si la dejas vacía. Enlace fijo a esta sección.">
          <AdminText :model-value="draftBlock.id ?? ''" mono placeholder="mi-seccion" @update:model-value="onAnchorInput(String($event))" />
        </AdminField>
      </div>

      <template v-if="draftBlock.type === 'paragraph' || draftBlock.type === 'heading' || draftBlock.type === 'quote' || draftBlock.type === 'callout'">
        <AdminField group required :label="draftBlock.type === 'heading' ? 'Texto del encabezado' : 'Texto'" :error="errorFor(`${pathPrefix}.segments`)">
          <AdminInlineEditor
            :model-value="draftBlock.segments ?? []"
            :allowed="draftBlock.type === 'heading' ? 'text' : 'full'"
            :footnote-ids="footnoteIds"
            :draftBlock-type="draftBlock.type"
            :split-on-enter="!full"
            :invalid="Boolean(errorFor(`${pathPrefix}.segments`))"
            :ariaLabel="`${meta.label}: texto`"
            :placeholder="draftBlock.type === 'heading' ? 'Título de la sección…' : 'Escribe el texto…'"
            @update:model-value="draftBlock.segments = $event"
            @split="onSplit"
            @merge-backward="emit('merge-backward')"
            @transform="onTransform"
            @create-footnote="emit('create-footnote', $event)"
            @open-picker="emit('open-picker')"
          />
        </AdminField>
      </template>

      <template v-if="draftBlock.type === 'quote'">
        <div v-if="citeOpen" class="admin-pair">
          <AdminField label="Atribución" required :error="errorFor(`${pathPrefix}.cite.text`)">
            <AdminText :model-value="draftBlock.cite?.text ?? ''" @update:model-value="draftBlock.cite.text = String($event)" />
          </AdminField>
          <AdminField label="Enlace" optional :error="errorFor(`${pathPrefix}.cite.href`)">
            <AdminText :model-value="draftBlock.cite?.href ?? ''" @update:model-value="draftBlock.cite.href = String($event) || undefined" />
          </AdminField>
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm justify-self-start" @click="removeCite">Quitar atribución</button>
        </div>
        <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addCite"><UiIcon name="plus" :size="12" /> Añadir atribución</button>
      </template>

      <template v-if="draftBlock.type === 'list'">
        <div class="admin-inline-fields">
          <AdminToggle :model-value="Boolean(draftBlock.ordered)" label="Lista numerada" @update:model-value="draftBlock.ordered = $event" />
          <AdminField v-if="draftBlock.ordered" label="Número inicial" optional>
            <AdminText :model-value="draftBlock.start ?? ''" numeric type="number" :min="1" @update:model-value="draftBlock.start = Number($event) || undefined" />
          </AdminField>
        </div>
        <AdminListItemsEditor
          :items="listItems"
          :footnote-ids="footnoteIds"
          :error-for="errorFor"
          :path-prefix="`${pathPrefix}.items`"
          @update:items="draftBlock.items = $event"
        />
      </template>

      <template v-if="draftBlock.type === 'code'">
        <div class="admin-trio">
          <AdminField class="admin-field-select" label="Lenguaje" required :error="errorFor(`${pathPrefix}.lang`)">
            <AdminText :model-value="draftBlock.lang ?? ''" mono placeholder="ts" :invalid="Boolean(errorFor(`${pathPrefix}.lang`))" @update:model-value="draftBlock.lang = String($event)" />
          </AdminField>
          <AdminField label="Etiqueta" required :error="errorFor(`${pathPrefix}.label`)">
            <AdminText :model-value="draftBlock.label ?? ''" placeholder="Nombre visible" :invalid="Boolean(errorFor(`${pathPrefix}.label`))" @update:model-value="draftBlock.label = String($event)" />
          </AdminField>
          <AdminField label="Archivo" optional>
            <AdminText :model-value="draftBlock.filename ?? ''" mono placeholder="src/app.ts" @update:model-value="draftBlock.filename = String($event) || undefined" />
          </AdminField>
        </div>
        <AdminField label="Código" required :error="errorFor(`${pathPrefix}.code`)">
          <textarea :value="draftBlock.code ?? ''" rows="10" class="admin-control w-full font-mono text-[12px] leading-relaxed" spellcheck="false" @input="draftBlock.code = ($event.target as HTMLTextAreaElement).value" />
        </AdminField>
      </template>

      <template v-if="draftBlock.type === 'image'">
        <div class="admin-pair">
          <AdminMediaField
            label="Imagen"
            scope="articles"
            :model-value="draftBlock.src ?? ''"
            required
            :error="errorFor(`${pathPrefix}.src`)"
            :preview-ratio="imagePreviewRatio ?? 'natural'"
            :preview-fit="imageFit"
            :preview-badge="imagePreviewBadge"
            :focus="draftBlock.focus"
            :zoom="draftBlock.zoom"
            editable-frame
            :intrinsic-width="draftBlock.width"
            :intrinsic-height="draftBlock.height"
            :recommended-width="1200"
            @update:model-value="draftBlock.src = String($event)"
            @uploaded="onImageUploaded"
            @update:focus="draftBlock.focus = $event"
            @update:zoom="draftBlock.zoom = $event"
          />
          <AdminMediaField
            label="Variante oscura"
            scope="articles"
            :model-value="draftBlock.darkSrc ?? ''"
            optional
            :error="errorFor(`${pathPrefix}.darkSrc`)"
            :preview-ratio="imagePreviewRatio ?? 'natural'"
            :preview-fit="imageFit"
            :preview-badge="imagePreviewBadge"
            :focus="draftBlock.darkFocus ?? draftBlock.focus"
            :zoom="draftBlock.darkZoom ?? draftBlock.zoom"
            editable-frame
            :recommended-width="1200"
            :compare-ratio="imageRatio"
            @update:model-value="draftBlock.darkSrc = String($event) || undefined"
            @update:focus="draftBlock.darkFocus = $event"
            @update:zoom="draftBlock.darkZoom = $event"
          />
        </div>
        <AdminAspectField
          :model-value="draftBlock.aspect"
          :src="draftBlock.src ?? ''"
          :dark-src="draftBlock.darkSrc ?? ''"
          :width="draftBlock.width"
          :height="draftBlock.height"
          :fit="imageFit"
          allow-fit
          fit-label="Ajuste de la imagen"
          fallback-aspect="original"
          label="Proporción de la imagen"
          @update:model-value="draftBlock.aspect = $event"
          @update:fit="draftBlock.fit = $event"
        />
        <AdminField class="admin-field-short" label="Ancho" hint="Columna sigue el ancho del texto; ancho completo ocupa todo el artículo.">
          <AdminSelect
            :model-value="draftBlock.display ?? 'column'"
            :options="imageDisplayOptions"
            @update:model-value="draftBlock.display = $event === 'wide' ? 'wide' : undefined"
          />
        </AdminField>
        <div v-if="hasAddableImageDetails" class="admin-detail-add admin-detail-add--compact">
          <span class="admin-detail-add__label">Añadir</span>
          <div class="admin-inline-fields">
            <button v-if="!imageAltVisible" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addImageAlt"><UiIcon name="plus" :size="12" /> Texto alternativo</button>
            <button v-if="draftBlock.caption === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addImageField('caption')"><UiIcon name="plus" :size="12" /> Pie</button>
            <button v-if="draftBlock.credit === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addImageField('credit')"><UiIcon name="plus" :size="12" /> Crédito</button>
            <button v-if="!hrefOpen" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addHref"><UiIcon name="plus" :size="12" /> Enlace</button>
          </div>
        </div>
        <div v-if="hasImageDetails" class="admin-details">
          <AdminDetailBlock v-if="imageAltVisible" title="Texto alternativo" required :removable="false">
            <AdminField label="Texto alternativo" hide-label required :error="errorFor(`${pathPrefix}.alt`)">
              <AdminText :model-value="draftBlock.alt ?? ''" placeholder="Describe la imagen" :maxlength="500" :invalid="Boolean(errorFor(`${pathPrefix}.alt`))" @update:model-value="onImageAlt" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="draftBlock.caption !== undefined" title="Pie" remove-label="Quitar pie" @remove="removeImageField('caption')">
            <AdminField label="Pie" hide-label optional :error="errorFor(`${pathPrefix}.caption`)">
              <AdminText :model-value="draftBlock.caption ?? ''" :maxlength="500" :invalid="Boolean(errorFor(`${pathPrefix}.caption`))" @update:model-value="draftBlock.caption = String($event)" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="draftBlock.credit !== undefined" title="Crédito" remove-label="Quitar crédito" @remove="removeImageField('credit')">
            <AdminField label="Crédito" hide-label optional :error="errorFor(`${pathPrefix}.credit`)">
              <AdminText :model-value="draftBlock.credit ?? ''" :maxlength="300" :invalid="Boolean(errorFor(`${pathPrefix}.credit`))" @update:model-value="draftBlock.credit = String($event)" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="hrefOpen" title="Enlace de la imagen" remove-label="Quitar enlace" @remove="draftBlock.href = undefined">
            <AdminField label="Enlace de la imagen" hide-label optional :error="errorFor(`${pathPrefix}.href`)">
              <AdminText :model-value="draftBlock.href ?? ''" :invalid="Boolean(errorFor(`${pathPrefix}.href`))" @update:model-value="draftBlock.href = String($event)" />
            </AdminField>
          </AdminDetailBlock>
        </div>
      </template>

      <AdminGalleryEditor v-if="draftBlock.type === 'gallery'" :block="draftBlock" :error-for="errorFor" :path-prefix="pathPrefix" @update:block="applyBlockUpdate" />

      <template v-if="draftBlock.type === 'callout'">
        <div class="admin-with-type">
          <AdminField label="Tono" optional><AdminSelect :model-value="draftBlock.tone ?? 'note'" :options="toneOptions" @update:model-value="draftBlock.tone = $event" /></AdminField>
          <AdminField label="Título" optional><AdminText :model-value="draftBlock.title ?? ''" @update:model-value="draftBlock.title = String($event) || undefined" /></AdminField>
        </div>
      </template>

      <template v-if="draftBlock.type === 'table'">
        <AdminTableEditor :block="draftBlock" :footnote-ids="footnoteIds" :error-for="errorFor" :path-prefix="pathPrefix" @update:block="applyBlockUpdate" />
      </template>

      <template v-if="draftBlock.type === 'embed'">
        <div class="admin-trio">
          <AdminField label="Proveedor" required><AdminSelect :model-value="draftBlock.provider ?? 'youtube'" :options="providerOptions" @update:model-value="draftBlock.provider = $event" /></AdminField>
          <AdminField label="URL https" required :error="errorFor(`${pathPrefix}.url`)"><AdminText :model-value="draftBlock.url ?? ''" mono :invalid="Boolean(errorFor(`${pathPrefix}.url`))" @update:model-value="draftBlock.url = String($event)" /></AdminField>
          <AdminField label="Proporción" optional><AdminSelect :model-value="draftBlock.aspect ?? ''" :options="aspectOptions" @update:model-value="draftBlock.aspect = $event || undefined" /></AdminField>
        </div>
        <div class="admin-pair">
          <AdminField label="Título" required :error="errorFor(`${pathPrefix}.title`)"><AdminText :model-value="draftBlock.title ?? ''" :invalid="Boolean(errorFor(`${pathPrefix}.title`))" @update:model-value="draftBlock.title = String($event)" /></AdminField>
          <AdminField label="Pie" optional><AdminText :model-value="draftBlock.caption ?? ''" @update:model-value="draftBlock.caption = String($event) || undefined" /></AdminField>
        </div>
      </template>

      <template v-if="draftBlock.type === 'file'">
        <div class="admin-pair">
          <AdminMediaField label="Archivo" kind="file" scope="articles" :model-value="draftBlock.src ?? ''" required :error="errorFor(`${pathPrefix}.src`)" @update:model-value="draftBlock.src = String($event)" />
          <AdminField label="Etiqueta" required :error="errorFor(`${pathPrefix}.label`)"><AdminText :model-value="draftBlock.label ?? ''" :invalid="Boolean(errorFor(`${pathPrefix}.label`))" @update:model-value="draftBlock.label = String($event)" /></AdminField>
        </div>
        <div class="admin-pair">
          <AdminField label="Metadato" optional><AdminText :model-value="draftBlock.meta ?? ''" placeholder="PDF · 2 MB" @update:model-value="draftBlock.meta = String($event) || undefined" /></AdminField>
          <AdminToggle :model-value="Boolean(draftBlock.download)" label="Forzar descarga" @update:model-value="draftBlock.download = $event" />
        </div>
      </template>

      <template v-if="draftBlock.type === 'divider'">
        <div class="border border-dashed border-line py-5 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Separador visual</div>
      </template>

      <template v-if="draftBlock.type === 'footnotes'">
        <div class="mb-2 flex items-center justify-between gap-2">
          <span class="admin-section-label">Definiciones</span>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="footnoteItems.length >= 100" @click="addFootnote"><UiIcon name="plus" :size="12" /> Nota</button>
        </div>
        <div v-for="(note, noteIndex) in footnoteItems" :key="noteIndex" class="admin-subpanel p-2.5">
          <div class="mb-1.5 flex items-center justify-between gap-1.5">
            <span class="admin-section-label">Nota {{ noteIndex + 1 }}</span>
            <button type="button" class="admin-icon-btn ml-auto" :disabled="footnoteItems.length <= 1" :aria-label="`Eliminar nota ${noteIndex + 1}`" @click="removeFootnote(noteIndex)"><UiIcon name="trash" :size="12" /></button>
          </div>
          <AdminInlineEditor
            :model-value="note.segments ?? []"
            :footnote-ids="footnoteIds"
            :invalid="Boolean(errorFor(`${pathPrefix}.items.${noteIndex}.segments`))"
            :ariaLabel="`Texto de la nota ${noteIndex + 1}`"
            placeholder="Texto de la nota…"
            @update:model-value="note.segments = $event"
          />
          <details class="mt-1.5">
            <summary class="cursor-pointer text-[12px] text-muted">Identificador avanzado ({{ note.id }})</summary>
            <label class="mt-1.5 flex items-center gap-2">
              <span class="sr-only">ID de la nota {{ noteIndex + 1 }}</span>
              <input :value="note.id" class="admin-control w-36 font-mono text-[12px]" placeholder="nota-1" aria-label="ID de la nota" @input="note.id = ($event.target as HTMLInputElement).value" />
            </label>
          </details>
          <p v-if="errorFor(`${pathPrefix}.items.${noteIndex}.id`)" class="mt-1 text-[12px] text-danger">{{ errorFor(`${pathPrefix}.items.${noteIndex}.id`) }}</p>
        </div>
        <p class="text-[12px] text-muted">Cada nota necesita una referencia en el texto. Las referencias se numeran automáticamente.</p>
      </template>

      <p v-if="errorFor(`${pathPrefix}.type`)" class="text-[12px] text-danger">{{ errorFor(`${pathPrefix}.type`) }}</p>
    </div>
  </article>
</template>
