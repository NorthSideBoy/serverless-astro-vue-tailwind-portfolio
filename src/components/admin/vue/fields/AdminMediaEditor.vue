<script setup lang="ts">
import { computed, watch } from 'vue'
import {
  isProjectMediaType,
  switchProjectMedia,
  type ProjectMediaType,
} from '@/components/admin/lib/mediaDraft'
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import AdminSelect from './AdminSelect.vue'
import AdminMediaField from './AdminMediaField.vue'
import AdminLocalized from './AdminLocalized.vue'

const props = defineProps<{
  media: Record<string, any>
  errorFor: (path: string) => string
  prefix: string
}>()

const type = computed<ProjectMediaType>(() =>
  isProjectMediaType(props.media.type) ? props.media.type : 'monogram',
)
const alt = computed(() => {
  if (!props.media.alt || typeof props.media.alt !== 'object') props.media.alt = { es: '', en: '' }
  return props.media.alt as { es?: string; en?: string }
})
const types: { value: ProjectMediaType; label: string; hint: string }[] = [
  { value: 'cover', label: 'Portada', hint: 'Dos imágenes: tema claro y tema oscuro.' },
  { value: 'logo', label: 'Logo', hint: 'Un archivo de logo.' },
  { value: 'monogram', label: 'Monograma', hint: 'Iniciales, sin imagen.' },
]
const surfaces = [
  { value: '', label: 'Automática' },
  { value: 'light', label: 'Superficie clara' },
  { value: 'dark', label: 'Superficie oscura' },
]
const selectedLabel = computed(() => types.find((option) => option.value === type.value)?.label ?? 'Monograma')

/**
 * Keep the three alternative shapes while the editor is open. The saved
 * document still has one type; a save replaces the draft and clears the cache.
 */
let mediaCache = new Map<ProjectMediaType, Record<string, any>>()
watch(() => props.media, () => { mediaCache = new Map() })

function changeType(next: ProjectMediaType) {
  if (next === type.value) return
  const result = switchProjectMedia(props.media, next, mediaCache)
  mediaCache = result.cache
  for (const key of Object.keys(props.media)) delete props.media[key]
  Object.assign(props.media, result.media)
}
</script>

<template>
  <div class="space-y-3" :data-media-type="type">
    <div class="grid gap-1.5 sm:grid-cols-3" role="group" aria-label="Tipo de medio">
      <button
        v-for="option in types"
        :key="option.value"
        type="button"
        class="border p-2.5 text-left transition"
        :class="type === option.value ? 'border-soft bg-soft/[0.05]' : 'border-line bg-page/40 hover:border-line-strong'"
        :aria-pressed="type === option.value"
        @click="changeType(option.value)"
      >
        <span class="block text-[12px] font-semibold text-ink">{{ option.label }}</span>
        <span class="mt-0.5 block text-[10.5px] leading-snug text-muted">{{ option.hint }}</span>
      </button>
    </div>

    <div class="space-y-1 border border-line bg-panel/15 px-3 py-2.5">
      <p class="text-[12px] leading-relaxed text-muted">
        Tipo seleccionado: <strong class="text-ink">{{ selectedLabel }}</strong>. Solo se guarda este medio; los campos de los otros tipos no se publican.
      </p>
      <p class="text-[11.5px] leading-relaxed text-muted">Cambiar de tipo conserva lo escrito en este editor hasta que guardes.</p>
    </div>

    <template v-if="type === 'cover'">
      <div class="grid gap-2 md:grid-cols-2">
        <AdminMediaField label="Imagen para tema claro" scope="projects" :model-value="media.light ?? ''" required hint="Se muestra cuando el visitante usa el tema claro." :error="errorFor(`${prefix}.light`)" @update:model-value="media.light = String($event)" @uploaded="media.width = $event.width; media.height = $event.height" />
        <AdminMediaField label="Imagen para tema oscuro" scope="projects" :model-value="media.dark ?? ''" required hint="Se muestra cuando el visitante usa el tema oscuro." :error="errorFor(`${prefix}.dark`)" @update:model-value="media.dark = String($event)" @uploaded="media.width = $event.width; media.height = $event.height" />
      </div>
      <AdminLocalized label="Texto alternativo de la portada" :model-value="alt" required hint="Describe la portada en ambos idiomas." :es-error="errorFor(`${prefix}.alt.es`)" :en-error="errorFor(`${prefix}.alt.en`)" :group-error="errorFor(`${prefix}.alt`)" @update:model-value="media.alt = $event" />
      <div class="grid gap-2 md:grid-cols-2">
        <AdminField label="Ancho de la imagen" required hint="Dimensiones reales de la portada." :error="errorFor(`${prefix}.width`)"><AdminText :model-value="media.width ?? ''" numeric type="number" :invalid="Boolean(errorFor(`${prefix}.width`))" @update:model-value="media.width = Number($event)" /></AdminField>
        <AdminField label="Alto de la imagen" required hint="Debe coincidir con la proporción de la portada." :error="errorFor(`${prefix}.height`)"><AdminText :model-value="media.height ?? ''" numeric type="number" :invalid="Boolean(errorFor(`${prefix}.height`))" @update:model-value="media.height = Number($event)" /></AdminField>
      </div>
    </template>

    <template v-else-if="type === 'logo'">
      <AdminMediaField label="Archivo del logo" scope="projects" :model-value="media.src ?? ''" required hint="Solo se usa con el tipo Logo." :error="errorFor(`${prefix}.src`)" @update:model-value="media.src = String($event)" @uploaded="media.width = $event.width; media.height = $event.height" />
      <div class="grid gap-2 md:grid-cols-3">
        <AdminField label="Ancho del logo" required hint="Dimensiones reales del archivo." :error="errorFor(`${prefix}.width`)"><AdminText :model-value="media.width ?? ''" numeric type="number" @update:model-value="media.width = Number($event)" /></AdminField>
        <AdminField label="Alto del logo" required hint="Debe coincidir con el ancho." :error="errorFor(`${prefix}.height`)"><AdminText :model-value="media.height ?? ''" numeric type="number" @update:model-value="media.height = Number($event)" /></AdminField>
        <AdminField label="Superficie" optional hint="Fondo sobre el que se muestra el logo."><AdminSelect :model-value="media.surface ?? ''" :options="surfaces" @update:model-value="media.surface = $event || undefined" /></AdminField>
      </div>
    </template>

    <template v-else>
      <AdminField label="Iniciales del monograma" required :error="errorFor(`${prefix}.label`)" hint="Una o dos letras visibles; sustituyen a la imagen cuando no hay logo.">
        <AdminText :model-value="media.label ?? ''" :invalid="Boolean(errorFor(`${prefix}.label`))" @update:model-value="media.label = String($event)" />
      </AdminField>
    </template>
  </div>
</template>
