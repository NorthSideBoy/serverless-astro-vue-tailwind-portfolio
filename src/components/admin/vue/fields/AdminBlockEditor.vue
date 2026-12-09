<script setup lang="ts">
import { computed, ref } from 'vue'
import { blockMeta } from '@/components/admin/lib/blocks'
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import AdminSelect from './AdminSelect.vue'
import AdminToggle from './AdminToggle.vue'
import AdminInlineEditor from './AdminInlineEditor.vue'
import AdminMediaField from './AdminMediaField.vue'
import AdminListItemsEditor from './AdminListItemsEditor.vue'
import AdminTableEditor from './AdminTableEditor.vue'
import AdminGalleryEditor from './AdminGalleryEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  block: Record<string, any>
  index: number
  total: number
  footnoteIds: string[]
  errorFor: (path: string) => string
  pathPrefix: string
  locked?: boolean
  dragging?: boolean
  dropTarget?: boolean
}>(), {
  locked: false,
  dragging: false,
  dropTarget: false,
})

const emit = defineEmits<{
  remove: []
  duplicate: []
  'move-up': []
  'move-down': []
  'insert-after': []
  'drag-start': [event: PointerEvent]
}>()

const collapsed = ref(false)
const meta = computed(() => blockMeta[props.block.type as keyof typeof blockMeta] ?? blockMeta.paragraph)
const blockId = computed(() => String(props.block.id ?? ''))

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
const fitOptions = [
  { value: 'cover', label: 'Cubrir' },
  { value: 'contain', label: 'Contener' },
]
const displayOptions = [
  { value: 'column', label: 'Columna' },
  { value: 'wide', label: 'Ancho completo' },
]

const citeOpen = computed(() => Boolean(props.block.cite && typeof props.block.cite === 'object' && !Array.isArray(props.block.cite)))
const dimensionsOpen = computed(() => props.block.width !== undefined || props.block.height !== undefined)
const listItems = computed(() => Array.isArray(props.block.items) ? props.block.items : [])
const footnoteItems = computed(() => Array.isArray(props.block.items) ? props.block.items : [])
const hrefOpen = computed(() => props.block.href !== undefined)

function addCite() {
  props.block.cite = { text: '' }
}
function removeCite() {
  delete props.block.cite
}
function addDimensions() {
  props.block.width = 1200
  props.block.height = 750
}
function removeDimensions() {
  delete props.block.width
  delete props.block.height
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
</script>

<template>
  <article
    class="border border-line bg-page/55"
    :data-block-type="block.type"
    :data-invalid="errorFor(pathPrefix) ? 'true' : undefined"
    :data-dragging="dragging ? 'true' : undefined"
    :data-drop-target="dropTarget ? 'true' : undefined"
  >
    <header class="flex flex-wrap items-center gap-2 border-b border-line bg-panel/30 px-3 py-2">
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
      <button type="button" class="admin-icon-btn" :aria-expanded="!collapsed" :aria-label="collapsed ? 'Expandir bloque' : 'Plegar bloque'" @click="collapsed = !collapsed">
        <UiIcon :name="collapsed ? 'chevron-right' : 'chevron-down'" :size="14" />
      </button>
      <UiIcon :name="meta.icon" :size="14" class="text-soft" />
      <span class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ String(index + 1).padStart(2, '0') }}</span>
      <span class="text-[12.5px] font-semibold text-ink">{{ meta.label }}</span>
      <span v-if="blockId" class="border border-line px-1.5 py-0.5 font-mono text-[10px] text-muted">#{{ blockId }}</span>
      <span v-if="locked" class="font-mono text-[10px] uppercase tracking-[0.06em] text-muted">Al final</span>
      <span class="flex-1" />
      <div class="flex items-center gap-0.5">
        <button type="button" class="admin-icon-btn" :disabled="index === 0 || locked" aria-label="Mover bloque arriba" @click="emit('move-up')"><UiIcon name="arrow-up" :size="13" /></button>
        <button type="button" class="admin-icon-btn" :disabled="index === total - 1 || locked" aria-label="Mover bloque abajo" @click="emit('move-down')"><UiIcon name="arrow-down" :size="13" /></button>
        <button v-if="!locked" type="button" class="admin-icon-btn" aria-label="Insertar bloque después" @click="emit('insert-after')"><UiIcon name="plus" :size="13" /></button>
        <button v-if="!locked" type="button" class="admin-icon-btn" aria-label="Duplicar bloque" @click="emit('duplicate')"><UiIcon name="copy" :size="13" /></button>
        <button type="button" class="admin-icon-btn hover:!text-danger" aria-label="Eliminar bloque" @click="emit('remove')"><UiIcon name="trash" :size="13" /></button>
      </div>
    </header>

    <div v-if="!collapsed" class="space-y-3 p-3.5">
      <p class="text-[12px] leading-relaxed text-muted">{{ meta.hint }}</p>

      <AdminField v-if="block.type === 'heading'" label="Ancla del encabezado" optional :error="errorFor(`${pathPrefix}.id`)" hint="Minúsculas y guiones. Sin ancla, la URL de la sección cambia si mueves el bloque.">
        <AdminText :model-value="block.id ?? ''" mono placeholder="mi-seccion" @update:model-value="block.id = String($event) || undefined" />
      </AdminField>

      <AdminField v-if="block.type === 'heading'" label="Nivel" required>
        <AdminSelect :model-value="String(block.level ?? 2)" :options="headingOptions" @update:model-value="block.level = Number($event)" />
      </AdminField>

      <template v-if="block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote' || block.type === 'callout'">
        <div>
          <span class="mb-1.5 flex flex-wrap items-baseline gap-x-2 text-[12px] font-medium text-ink">
            <span>{{ block.type === 'heading' ? 'Texto del encabezado' : 'Texto' }}</span>
            <span class="font-mono text-[10px] uppercase tracking-[0.1em] text-[color:var(--admin-icon-ink)]">Requerido</span>
          </span>
          <AdminInlineEditor
            :model-value="block.segments ?? []"
            :allowed="block.type === 'heading' ? 'text' : 'full'"
            :footnote-ids="footnoteIds"
            :invalid="Boolean(errorFor(`${pathPrefix}.segments`))"
            :aria-label="`${meta.label}: texto`"
            :placeholder="block.type === 'heading' ? 'Título de la sección…' : 'Escribe el texto…'"
            @update:model-value="block.segments = $event"
          />
          <p v-if="errorFor(`${pathPrefix}.segments`)" class="mt-1 text-[12px] text-danger">{{ errorFor(`${pathPrefix}.segments`) }}</p>
        </div>
      </template>

      <template v-if="block.type === 'quote'">
        <div v-if="citeOpen" class="grid gap-2 border border-line bg-panel/20 p-2.5 md:grid-cols-[1fr_1fr_auto]">
          <AdminField label="Atribución" required>
            <AdminText :model-value="block.cite?.text ?? ''" @update:model-value="block.cite.text = String($event)" />
          </AdminField>
          <AdminField label="Enlace" optional>
            <AdminText :model-value="block.cite?.href ?? ''" @update:model-value="block.cite.href = String($event) || undefined" />
          </AdminField>
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end" @click="removeCite">Quitar</button>
        </div>
        <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addCite"><UiIcon name="plus" :size="12" /> Añadir atribución</button>
      </template>

      <template v-if="block.type === 'list'">
        <div class="grid gap-2 sm:grid-cols-2">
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
        <div class="grid gap-2 md:grid-cols-3">
          <AdminField label="Lenguaje" required :error="errorFor(`${pathPrefix}.lang`)">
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
        <div class="grid gap-2 md:grid-cols-2">
          <AdminMediaField label="Fuente" scope="articles" :model-value="block.src ?? ''" required :error="errorFor(`${pathPrefix}.src`)" @update:model-value="block.src = String($event)" @uploaded="block.width = $event.width; block.height = $event.height" />
          <AdminMediaField label="Fuente oscura" scope="articles" :model-value="block.darkSrc ?? ''" optional :error="errorFor(`${pathPrefix}.darkSrc`)" @update:model-value="block.darkSrc = String($event) || undefined" />
        </div>
        <div class="grid gap-2 md:grid-cols-2">
          <AdminField label="Texto alternativo" required :error="errorFor(`${pathPrefix}.alt`)">
            <AdminText :model-value="block.alt ?? ''" @update:model-value="block.alt = String($event)" />
          </AdminField>
          <AdminField label="Pie" optional><AdminText :model-value="block.caption ?? ''" @update:model-value="block.caption = String($event) || undefined" /></AdminField>
        </div>
        <div class="grid gap-2 md:grid-cols-3">
          <AdminField label="Crédito" optional><AdminText :model-value="block.credit ?? ''" @update:model-value="block.credit = String($event) || undefined" /></AdminField>
          <AdminField label="Ajuste" optional><AdminSelect :model-value="block.fit ?? 'cover'" :options="fitOptions" @update:model-value="block.fit = $event" /></AdminField>
          <AdminField label="Ancho" optional><AdminSelect :model-value="block.display ?? 'column'" :options="displayOptions" @update:model-value="block.display = $event" /></AdminField>
        </div>
        <div v-if="dimensionsOpen" class="grid gap-2 md:grid-cols-3">
          <AdminField label="Ancho en px" optional><AdminText :model-value="block.width ?? ''" numeric type="number" @update:model-value="block.width = Number($event) || undefined" /></AdminField>
          <AdminField label="Alto en px" optional><AdminText :model-value="block.height ?? ''" numeric type="number" @update:model-value="block.height = Number($event) || undefined" /></AdminField>
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end" @click="removeDimensions">Quitar dimensiones</button>
        </div>
        <div class="flex flex-wrap gap-2">
          <button v-if="!dimensionsOpen" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addDimensions">Añadir dimensiones</button>
          <button v-if="!hrefOpen" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addHref">Añadir enlace</button>
          <template v-else>
            <AdminField label="Enlace de la imagen" requirement="conditional" requirement-detail="si lo añades" class="min-w-[16rem] flex-1"><AdminText :model-value="block.href ?? ''" @update:model-value="block.href = String($event) || undefined" /></AdminField>
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end" @click="block.href = undefined">Quitar enlace</button>
          </template>
        </div>
      </template>

      <AdminGalleryEditor v-if="block.type === 'gallery'" :block="block" :error-for="errorFor" :path-prefix="pathPrefix" />

      <template v-if="block.type === 'callout'">
        <div class="grid gap-2 md:grid-cols-2">
          <AdminField label="Tono" optional><AdminSelect :model-value="block.tone ?? 'note'" :options="toneOptions" @update:model-value="block.tone = $event" /></AdminField>
          <AdminField label="Título" optional><AdminText :model-value="block.title ?? ''" @update:model-value="block.title = String($event) || undefined" /></AdminField>
        </div>
      </template>

      <template v-if="block.type === 'table'">
        <AdminTableEditor :block="block" :footnote-ids="footnoteIds" :error-for="errorFor" :path-prefix="pathPrefix" />
      </template>

      <template v-if="block.type === 'embed'">
        <div class="grid gap-2 md:grid-cols-3">
          <AdminField label="Proveedor" required><AdminSelect :model-value="block.provider ?? 'youtube'" :options="providerOptions" @update:model-value="block.provider = $event" /></AdminField>
          <AdminField label="URL https" required :error="errorFor(`${pathPrefix}.url`)"><AdminText :model-value="block.url ?? ''" mono :invalid="Boolean(errorFor(`${pathPrefix}.url`))" @update:model-value="block.url = String($event)" /></AdminField>
          <AdminField label="Proporción" optional><AdminSelect :model-value="block.aspect ?? ''" :options="aspectOptions" @update:model-value="block.aspect = $event || undefined" /></AdminField>
        </div>
        <div class="grid gap-2 md:grid-cols-2">
          <AdminField label="Título" required :error="errorFor(`${pathPrefix}.title`)"><AdminText :model-value="block.title ?? ''" :invalid="Boolean(errorFor(`${pathPrefix}.title`))" @update:model-value="block.title = String($event)" /></AdminField>
          <AdminField label="Pie" optional><AdminText :model-value="block.caption ?? ''" @update:model-value="block.caption = String($event) || undefined" /></AdminField>
        </div>
      </template>

      <template v-if="block.type === 'file'">
        <div class="grid gap-2 md:grid-cols-2">
          <AdminMediaField label="Archivo" kind="file" scope="articles" :model-value="block.src ?? ''" required :error="errorFor(`${pathPrefix}.src`)" @update:model-value="block.src = String($event)" />
          <AdminField label="Etiqueta" required :error="errorFor(`${pathPrefix}.label`)"><AdminText :model-value="block.label ?? ''" :invalid="Boolean(errorFor(`${pathPrefix}.label`))" @update:model-value="block.label = String($event)" /></AdminField>
        </div>
        <div class="grid gap-2 md:grid-cols-2">
          <AdminField label="Metadato" optional><AdminText :model-value="block.meta ?? ''" placeholder="PDF · 2 MB" @update:model-value="block.meta = String($event) || undefined" /></AdminField>
          <AdminToggle :model-value="Boolean(block.download)" label="Forzar descarga" @update:model-value="block.download = $event" />
        </div>
      </template>

      <template v-if="block.type === 'divider'">
        <div class="border border-dashed border-line py-5 text-center font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Separador visual</div>
      </template>

      <template v-if="block.type === 'footnotes'">
        <div class="mb-2 flex items-center justify-between gap-2">
          <span class="admin-section-label">Definiciones</span>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="footnoteItems.length >= 100" @click="addFootnote"><UiIcon name="plus" :size="12" /> Nota</button>
        </div>
        <div v-for="(note, noteIndex) in footnoteItems" :key="noteIndex" class="border border-line bg-page/35 p-2.5">
          <div class="mb-1.5 flex items-center gap-1.5">
            <input :value="note.id" class="admin-control w-32 font-mono text-[12px]" placeholder="nota-1" aria-label="ID de la nota" @input="note.id = ($event.target as HTMLInputElement).value" />
            <button type="button" class="admin-icon-btn ml-auto" :disabled="footnoteItems.length <= 1" aria-label="Eliminar nota" @click="removeFootnote(noteIndex)"><UiIcon name="trash" :size="12" /></button>
          </div>
          <AdminInlineEditor
            :model-value="note.segments ?? []"
            :footnote-ids="footnoteIds"
            :invalid="Boolean(errorFor(`${pathPrefix}.items.${noteIndex}.segments`))"
            :aria-label="`Texto de la nota ${noteIndex + 1}`"
            placeholder="Texto de la nota…"
            @update:model-value="note.segments = $event"
          />
          <p v-if="errorFor(`${pathPrefix}.items.${noteIndex}.id`)" class="mt-1 text-[12px] text-danger">{{ errorFor(`${pathPrefix}.items.${noteIndex}.id`) }}</p>
        </div>
        <p class="text-[12px] leading-relaxed text-muted">El bloque de notas debe ser el último del artículo. Cada nota necesita una referencia en el texto.</p>
      </template>

      <p v-if="errorFor(`${pathPrefix}.type`)" class="text-[12px] text-danger">{{ errorFor(`${pathPrefix}.type`) }}</p>
    </div>
  </article>
</template>
