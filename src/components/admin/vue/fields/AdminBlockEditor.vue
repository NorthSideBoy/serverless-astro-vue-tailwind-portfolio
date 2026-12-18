<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { InlineNode } from '@/data/schemas/article'
import { blockMeta, type BlockTransformKind } from '@/components/admin/lib/blocks'
import { slugify } from '@/components/admin/lib/factories'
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
}>()

const menu = ref<HTMLDetailsElement | null>(null)
const meta = computed(() => blockMeta[props.block.type as keyof typeof blockMeta] ?? blockMeta.paragraph)
const blockId = computed(() => String(props.block.id ?? ''))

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
  const block = props.block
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

const citeOpen = computed(() => Boolean(props.block.cite && typeof props.block.cite === 'object' && !Array.isArray(props.block.cite)))
const imagePreviewRatio = computed(() => frameAspectStyle(props.block)?.aspectRatio)
const imageFit = computed<ImageFit>(() => (isImageFit(props.block.fit) ? props.block.fit : 'cover'))
const imageRatio = computed(() => {
  const width = Number(props.block.width)
  const height = Number(props.block.height)
  return width > 0 && height > 0 ? width / height : undefined
})
const imagePreviewBadge = computed(() => {
  if (!props.block.src) return ''
  return imagePreviewLabel({
    aspect: props.block.aspect,
    width: props.block.width,
    height: props.block.height,
    fit: imageFit.value,
    fallbackAspect: 'original',
  })
})
const listItems = computed(() => Array.isArray(props.block.items) ? props.block.items : [])
const footnoteItems = computed(() => Array.isArray(props.block.items) ? props.block.items : [])
const hrefOpen = computed(() => props.block.href !== undefined)
const imageAltOpen = ref(false)
const imageAltVisible = computed(() =>
  Boolean(String(props.block.alt ?? '').trim())
  || imageAltOpen.value
  || Boolean(props.errorFor(`${props.pathPrefix}.alt`)),
)
const hasAddableImageDetails = computed(() => props.block.type === 'image' && (
  !imageAltVisible.value
  || props.block.caption === undefined
  || props.block.credit === undefined
  || props.block.href === undefined
))
const hasImageDetails = computed(() => props.block.type === 'image' && (
  imageAltVisible.value
  || props.block.caption !== undefined
  || props.block.credit !== undefined
  || props.block.href !== undefined
))

watch(() => props.block, () => { imageAltOpen.value = false })
watch(() => props.block.type, () => { imageAltOpen.value = false })

function addImageAlt() {
  imageAltOpen.value = true
  if (props.block.alt === undefined) props.block.alt = ''
}

function onImageAlt(value: string | number) {
  imageAltOpen.value = true
  props.block.alt = String(value)
}

function addImageField(key: 'caption' | 'credit') {
  props.block[key] = ''
}

function removeImageField(key: 'caption' | 'credit') {
  delete props.block[key]
}

const reservedAnchors = new Set([
  'main', 'top', 'mobile-menu', 'home', 'contact', 'blog', 'projects', 'stack',
  'experience', 'education', 'certifications', 'reviews', 'services', 'skills',
  'testimonials', 'site-header', 'site-footer',
])
const idEdited = ref(Boolean(props.block.type === 'heading' && props.block.id))
const headingText = computed(() => props.block.type === 'heading' ? segmentText(props.block.segments) : '')

watch(headingText, (text) => {
  if (props.block.type !== 'heading' || idEdited.value) return
  const suggestion = slugify(text).slice(0, 80).replace(/-+$/g, '')
  props.block.id = suggestion && !reservedAnchors.has(suggestion) && !suggestion.startsWith('fn-')
    ? suggestion
    : undefined
})

watch(() => props.block.type, (type) => {
  idEdited.value = Boolean(type === 'heading' && props.block.id)
})

function onAnchorInput(value: string) {
  const trimmed = value.trim()
  if (!trimmed) {
    idEdited.value = false
    const suggestion = slugify(headingText.value).slice(0, 80).replace(/-+$/g, '')
    props.block.id = suggestion && !reservedAnchors.has(suggestion) ? suggestion : undefined
    return
  }
  idEdited.value = true
  props.block.id = String(value)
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
  props.block.cite = { text: '' }
}
function removeCite() {
  delete props.block.cite
}
function onImageUploaded(size: { width: number; height: number }) {
  const hadAspect = Boolean(props.block.aspect)
  props.block.width = size.width
  props.block.height = size.height
  if (!hadAspect) {
    props.block.aspect = effectiveAspectValue(undefined, size.width, size.height, 'original')
  }
}
function addHref() {
  props.block.href = ''
}

function addFootnote() {
  if (!Array.isArray(props.block.items)) props.block.items = []
  const ids = new Set(props.block.items.map((item: { id?: string }) => item.id))
  let sequence = props.block.items.length + 1
  while (ids.has(`nota-${sequence}`)) sequence++
  props.block.items.push({ id: `nota-${sequence}`, segments: [{ type: 'text', text: '' }] })
}
function removeFootnote(index: number) {
  if (!Array.isArray(props.block.items) || props.block.items.length <= 1) return
  props.block.items.splice(index, 1)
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
    class="admin-subpanel admin-block"
    :data-block-type="block.type"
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
      <button type="button" data-block-toggle class="admin-icon-btn shrink-0" :aria-expanded="!collapsed" :aria-label="collapsed ? 'Expandir bloque' : 'Plegar bloque'" @click="emit('toggle')">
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
      <div v-if="block.type === 'heading'" class="admin-with-type">
        <AdminField class="admin-field-select" label="Nivel" required>
          <AdminSelect :model-value="String(block.level ?? 2)" :options="headingOptions" @update:model-value="block.level = Number($event)" />
        </AdminField>
        <AdminField label="Ancla del encabezado" optional :error="errorFor(`${pathPrefix}.id`)" hint="Se genera desde el texto si la dejas vacía. Enlace fijo a esta sección.">
          <AdminText :model-value="block.id ?? ''" mono placeholder="mi-seccion" @update:model-value="onAnchorInput(String($event))" />
        </AdminField>
      </div>

      <template v-if="block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote' || block.type === 'callout'">
        <AdminField group required :label="block.type === 'heading' ? 'Texto del encabezado' : 'Texto'" :error="errorFor(`${pathPrefix}.segments`)">
          <AdminInlineEditor
            :model-value="block.segments ?? []"
            :allowed="block.type === 'heading' ? 'text' : 'full'"
            :footnote-ids="footnoteIds"
            :block-type="block.type"
            :split-on-enter="!full"
            :invalid="Boolean(errorFor(`${pathPrefix}.segments`))"
            :ariaLabel="`${meta.label}: texto`"
            :placeholder="block.type === 'heading' ? 'Título de la sección…' : 'Escribe el texto…'"
            @update:model-value="block.segments = $event"
            @split="onSplit"
            @merge-backward="emit('merge-backward')"
            @transform="onTransform"
            @create-footnote="emit('create-footnote', $event)"
            @open-picker="emit('open-picker')"
          />
        </AdminField>
      </template>

      <template v-if="block.type === 'quote'">
        <div v-if="citeOpen" class="admin-pair">
          <AdminField label="Atribución" required :error="errorFor(`${pathPrefix}.cite.text`)">
            <AdminText :model-value="block.cite?.text ?? ''" @update:model-value="block.cite.text = String($event)" />
          </AdminField>
          <AdminField label="Enlace" optional :error="errorFor(`${pathPrefix}.cite.href`)">
            <AdminText :model-value="block.cite?.href ?? ''" @update:model-value="block.cite.href = String($event) || undefined" />
          </AdminField>
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm justify-self-start" @click="removeCite">Quitar atribución</button>
        </div>
        <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addCite"><UiIcon name="plus" :size="12" /> Añadir atribución</button>
      </template>

      <template v-if="block.type === 'list'">
        <div class="admin-inline-fields">
          <AdminToggle :model-value="Boolean(block.ordered)" label="Lista numerada" @update:model-value="block.ordered = $event" />
          <AdminField v-if="block.ordered" label="Número inicial" optional>
            <AdminText :model-value="block.start ?? ''" numeric type="number" :min="1" @update:model-value="block.start = Number($event) || undefined" />
          </AdminField>
        </div>
        <AdminListItemsEditor
          :items="listItems"
          :footnote-ids="footnoteIds"
          :error-for="errorFor"
          :path-prefix="`${pathPrefix}.items`"
        />
      </template>

      <template v-if="block.type === 'code'">
        <div class="admin-trio">
          <AdminField class="admin-field-select" label="Lenguaje" required :error="errorFor(`${pathPrefix}.lang`)">
            <AdminText :model-value="block.lang ?? ''" mono placeholder="ts" :invalid="Boolean(errorFor(`${pathPrefix}.lang`))" @update:model-value="block.lang = String($event)" />
          </AdminField>
          <AdminField label="Etiqueta" required :error="errorFor(`${pathPrefix}.label`)">
            <AdminText :model-value="block.label ?? ''" placeholder="Nombre visible" :invalid="Boolean(errorFor(`${pathPrefix}.label`))" @update:model-value="block.label = String($event)" />
          </AdminField>
          <AdminField label="Archivo" optional>
            <AdminText :model-value="block.filename ?? ''" mono placeholder="src/app.ts" @update:model-value="block.filename = String($event) || undefined" />
          </AdminField>
        </div>
        <AdminField label="Código" required :error="errorFor(`${pathPrefix}.code`)">
          <textarea :value="block.code ?? ''" rows="10" class="admin-control w-full font-mono text-[12px] leading-relaxed" spellcheck="false" @input="block.code = ($event.target as HTMLTextAreaElement).value" />
        </AdminField>
      </template>

      <template v-if="block.type === 'image'">
        <div class="admin-pair">
          <AdminMediaField
            label="Imagen"
            scope="articles"
            :model-value="block.src ?? ''"
            required
            :error="errorFor(`${pathPrefix}.src`)"
            :preview-ratio="imagePreviewRatio ?? 'natural'"
            :preview-fit="imageFit"
            :preview-badge="imagePreviewBadge"
            :focus="block.focus"
            :zoom="block.zoom"
            editable-frame
            :intrinsic-width="block.width"
            :intrinsic-height="block.height"
            :recommended-width="1200"
            @update:model-value="block.src = String($event)"
            @uploaded="onImageUploaded"
            @update:focus="block.focus = $event"
            @update:zoom="block.zoom = $event"
          />
          <AdminMediaField
            label="Variante oscura"
            scope="articles"
            :model-value="block.darkSrc ?? ''"
            optional
            :error="errorFor(`${pathPrefix}.darkSrc`)"
            :preview-ratio="imagePreviewRatio ?? 'natural'"
            :preview-fit="imageFit"
            :preview-badge="imagePreviewBadge"
            :focus="block.darkFocus"
            :zoom="block.darkZoom"
            editable-frame
            :recommended-width="1200"
            :compare-ratio="imageRatio"
            @update:model-value="block.darkSrc = String($event) || undefined"
            @update:focus="block.darkFocus = $event"
            @update:zoom="block.darkZoom = $event"
          />
        </div>
        <AdminAspectField
          :model-value="block.aspect"
          :src="block.src ?? ''"
          :dark-src="block.darkSrc ?? ''"
          :width="block.width"
          :height="block.height"
          :fit="imageFit"
          allow-fit
          fit-label="Ajuste de la imagen"
          fallback-aspect="original"
          label="Proporción de la imagen"
          @update:model-value="block.aspect = $event"
          @update:fit="block.fit = $event"
        />
        <div v-if="hasAddableImageDetails" class="admin-detail-add admin-detail-add--compact">
          <span class="admin-detail-add__label">Añadir</span>
          <div class="admin-inline-fields">
            <button v-if="!imageAltVisible" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addImageAlt"><UiIcon name="plus" :size="12" /> Texto alternativo</button>
            <button v-if="block.caption === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addImageField('caption')"><UiIcon name="plus" :size="12" /> Pie</button>
            <button v-if="block.credit === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addImageField('credit')"><UiIcon name="plus" :size="12" /> Crédito</button>
            <button v-if="!hrefOpen" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addHref"><UiIcon name="plus" :size="12" /> Enlace</button>
          </div>
        </div>
        <div v-if="hasImageDetails" class="admin-details">
          <AdminDetailBlock v-if="imageAltVisible" title="Texto alternativo" required :removable="false">
            <AdminField label="Texto alternativo" hide-label required :error="errorFor(`${pathPrefix}.alt`)">
              <AdminText :model-value="block.alt ?? ''" placeholder="Describe la imagen" :maxlength="500" :invalid="Boolean(errorFor(`${pathPrefix}.alt`))" @update:model-value="onImageAlt" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="block.caption !== undefined" title="Pie" remove-label="Quitar pie" @remove="removeImageField('caption')">
            <AdminField label="Pie" hide-label optional :error="errorFor(`${pathPrefix}.caption`)">
              <AdminText :model-value="block.caption ?? ''" :maxlength="500" :invalid="Boolean(errorFor(`${pathPrefix}.caption`))" @update:model-value="block.caption = String($event)" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="block.credit !== undefined" title="Crédito" remove-label="Quitar crédito" @remove="removeImageField('credit')">
            <AdminField label="Crédito" hide-label optional :error="errorFor(`${pathPrefix}.credit`)">
              <AdminText :model-value="block.credit ?? ''" :maxlength="300" :invalid="Boolean(errorFor(`${pathPrefix}.credit`))" @update:model-value="block.credit = String($event)" />
            </AdminField>
          </AdminDetailBlock>
          <AdminDetailBlock v-if="hrefOpen" title="Enlace de la imagen" remove-label="Quitar enlace" @remove="block.href = undefined">
            <AdminField label="Enlace de la imagen" hide-label optional :error="errorFor(`${pathPrefix}.href`)">
              <AdminText :model-value="block.href ?? ''" :invalid="Boolean(errorFor(`${pathPrefix}.href`))" @update:model-value="block.href = String($event)" />
            </AdminField>
          </AdminDetailBlock>
        </div>
      </template>

      <AdminGalleryEditor v-if="block.type === 'gallery'" :block="block" :error-for="errorFor" :path-prefix="pathPrefix" />

      <template v-if="block.type === 'callout'">
        <div class="admin-with-type">
          <AdminField label="Tono" optional><AdminSelect :model-value="block.tone ?? 'note'" :options="toneOptions" @update:model-value="block.tone = $event" /></AdminField>
          <AdminField label="Título" optional><AdminText :model-value="block.title ?? ''" @update:model-value="block.title = String($event) || undefined" /></AdminField>
        </div>
      </template>

      <template v-if="block.type === 'table'">
        <AdminTableEditor :block="block" :footnote-ids="footnoteIds" :error-for="errorFor" :path-prefix="pathPrefix" />
      </template>

      <template v-if="block.type === 'embed'">
        <div class="admin-trio">
          <AdminField label="Proveedor" required><AdminSelect :model-value="block.provider ?? 'youtube'" :options="providerOptions" @update:model-value="block.provider = $event" /></AdminField>
          <AdminField label="URL https" required :error="errorFor(`${pathPrefix}.url`)"><AdminText :model-value="block.url ?? ''" mono :invalid="Boolean(errorFor(`${pathPrefix}.url`))" @update:model-value="block.url = String($event)" /></AdminField>
          <AdminField label="Proporción" optional><AdminSelect :model-value="block.aspect ?? ''" :options="aspectOptions" @update:model-value="block.aspect = $event || undefined" /></AdminField>
        </div>
        <div class="admin-pair">
          <AdminField label="Título" required :error="errorFor(`${pathPrefix}.title`)"><AdminText :model-value="block.title ?? ''" :invalid="Boolean(errorFor(`${pathPrefix}.title`))" @update:model-value="block.title = String($event)" /></AdminField>
          <AdminField label="Pie" optional><AdminText :model-value="block.caption ?? ''" @update:model-value="block.caption = String($event) || undefined" /></AdminField>
        </div>
      </template>

      <template v-if="block.type === 'file'">
        <div class="admin-pair">
          <AdminMediaField label="Archivo" kind="file" scope="articles" :model-value="block.src ?? ''" required :error="errorFor(`${pathPrefix}.src`)" @update:model-value="block.src = String($event)" />
          <AdminField label="Etiqueta" required :error="errorFor(`${pathPrefix}.label`)"><AdminText :model-value="block.label ?? ''" :invalid="Boolean(errorFor(`${pathPrefix}.label`))" @update:model-value="block.label = String($event)" /></AdminField>
        </div>
        <div class="admin-pair">
          <AdminField label="Metadato" optional><AdminText :model-value="block.meta ?? ''" placeholder="PDF · 2 MB" @update:model-value="block.meta = String($event) || undefined" /></AdminField>
          <AdminToggle :model-value="Boolean(block.download)" label="Forzar descarga" @update:model-value="block.download = $event" />
        </div>
      </template>

      <template v-if="block.type === 'divider'">
        <div class="border border-dashed border-line py-5 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Separador visual</div>
      </template>

      <template v-if="block.type === 'footnotes'">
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
