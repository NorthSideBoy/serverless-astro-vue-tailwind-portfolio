<script setup lang="ts">
import { computed, shallowRef, watch } from 'vue'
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
const types: { value: ProjectMediaType; label: string }[] = [
  { value: 'cover', label: 'Portada' },
  { value: 'logo', label: 'Logo' },
  { value: 'monogram', label: 'Monograma' },
]
const surfaces = [
  { value: '', label: 'Automática' },
  { value: 'light', label: 'Superficie clara' },
  { value: 'dark', label: 'Superficie oscura' },
]
/**
 * Keep the three alternative shapes while the editor is open. The saved
 * document still has one type; a save replaces the draft and clears the cache.
 */
const mediaCache = shallowRef(new Map<ProjectMediaType, Record<string, any>>())
watch(() => props.media, () => { mediaCache.value = new Map() })

function changeType(next: ProjectMediaType) {
  if (next === type.value) return
  const result = switchProjectMedia(props.media, next, mediaCache.value)
  mediaCache.value = result.cache
  for (const key of Object.keys(props.media)) delete props.media[key]
  Object.assign(props.media, result.media)
}
</script>

<template>
  <div class="space-y-3" :data-media-type="type">
    <div class="inline-flex max-w-full flex-wrap gap-1 rounded-lg bg-page/40 p-1" role="group" aria-label="Tipo de medio">
      <button
        v-for="option in types"
        :key="option.value"
        type="button"
        class="min-h-10 cursor-pointer rounded-md border px-3 text-[13px] font-medium transition-colors"
        :class="type === option.value ? 'border-soft bg-soft/[0.05] text-soft' : 'border-line text-muted hover:border-line-strong hover:text-ink'"
        :aria-pressed="type === option.value"
        @click="changeType(option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <p v-if="mediaCache.size" role="status" class="text-[12px] text-muted">Solo se guardará el tipo seleccionado.</p>

    <template v-if="type === 'cover'">
      <div class="admin-pair">
        <AdminMediaField label="Imagen para tema claro" scope="projects" :model-value="media.light ?? ''" required :error="errorFor(`${prefix}.light`)" @update:model-value="media.light = String($event)" @uploaded="media.width = $event.width; media.height = $event.height" />
        <AdminMediaField label="Imagen para tema oscuro" scope="projects" :model-value="media.dark ?? ''" required :error="errorFor(`${prefix}.dark`)" @update:model-value="media.dark = String($event)" @uploaded="media.width = $event.width; media.height = $event.height" />
      </div>
      <AdminLocalized label="Texto alternativo de la portada" :model-value="alt" required :es-error="errorFor(`${prefix}.alt.es`)" :en-error="errorFor(`${prefix}.alt.en`)" :group-error="errorFor(`${prefix}.alt`)" @update:model-value="media.alt = $event" />
      <div class="admin-inline-fields">
        <AdminField label="Ancho (px)" required :error="errorFor(`${prefix}.width`)"><AdminText :model-value="media.width ?? ''" numeric type="number" :invalid="Boolean(errorFor(`${prefix}.width`))" @update:model-value="media.width = Number($event)" /></AdminField>
        <AdminField label="Alto (px)" required :error="errorFor(`${prefix}.height`)"><AdminText :model-value="media.height ?? ''" numeric type="number" :invalid="Boolean(errorFor(`${prefix}.height`))" @update:model-value="media.height = Number($event)" /></AdminField>
      </div>
    </template>

    <template v-else-if="type === 'logo'">
      <AdminMediaField label="Archivo del logo" scope="projects" :model-value="media.src ?? ''" required :error="errorFor(`${prefix}.src`)" @update:model-value="media.src = String($event)" @uploaded="media.width = $event.width; media.height = $event.height" />
      <div class="admin-inline-fields">
        <AdminField label="Ancho (px)" required :error="errorFor(`${prefix}.width`)"><AdminText :model-value="media.width ?? ''" numeric type="number" @update:model-value="media.width = Number($event)" /></AdminField>
        <AdminField label="Alto (px)" required :error="errorFor(`${prefix}.height`)"><AdminText :model-value="media.height ?? ''" numeric type="number" @update:model-value="media.height = Number($event)" /></AdminField>
        <AdminField label="Fondo del logo" optional><AdminSelect :model-value="media.surface ?? ''" :options="surfaces" @update:model-value="media.surface = $event || undefined" /></AdminField>
      </div>
    </template>

    <template v-else>
      <AdminField class="admin-field-short" label="Iniciales del monograma" required :error="errorFor(`${prefix}.label`)" hint="Una o dos letras.">
        <AdminText :model-value="media.label ?? ''" :invalid="Boolean(errorFor(`${prefix}.label`))" @update:model-value="media.label = String($event)" />
      </AdminField>
    </template>
  </div>
</template>
