<script setup lang="ts">
import { computed, ref, shallowRef, toRaw, watch } from 'vue'
import {
  isProjectMediaType,
  switchProjectMedia,
  type ProjectMediaType,
} from '@/components/admin/lib/mediaDraft'
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import { isImageFit, type ImageFit } from '@/data/imageFit'
import { imagePreviewLabel } from '@/components/admin/lib/imageLabels'
import AdminMediaField from './AdminMediaField.vue'
import AdminAspectField from './AdminAspectField.vue'
import AdminLocalized from './AdminLocalized.vue'
import AdminDetailBlock from '../editors/AdminDetailBlock.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  errorFor: (path: string) => string
  prefix: string
}>()
const media = defineModel<Record<string, any>>('media', { required: true })

const type = computed<ProjectMediaType>(() =>
  isProjectMediaType(media.value.type) ? media.value.type : 'monogram',
)
const alt = computed(() => {
  const value = media.value.alt
  return value && typeof value === 'object' && !Array.isArray(value)
    ? value as { es?: string; en?: string }
    : { es: '', en: '' }
})
const altOpen = ref(false)
const altVisible = computed(() =>
  Boolean(String(alt.value.es ?? '').trim() || String(alt.value.en ?? '').trim())
  || altOpen.value
  || Boolean(
    props.errorFor(`${props.prefix}.alt`)
    || props.errorFor(`${props.prefix}.alt.es`)
    || props.errorFor(`${props.prefix}.alt.en`),
  ),
)

let lastEmitted: Record<string, any> | null = null
function setMedia(next: Record<string, any>) {
  lastEmitted = next
  media.value = next
}
function patchMedia(patch: Record<string, any>) {
  setMedia({ ...media.value, ...patch })
}

function addAlt() {
  altOpen.value = true
}

function onAlt(value: { es?: string; en?: string }) {
  altOpen.value = true
  patchMedia({ alt: value })
}
const coverFit = computed<ImageFit>(() => (isImageFit(media.value.fit) ? media.value.fit : 'cover'))
const logoFit = computed<ImageFit>(() => (isImageFit(media.value.fit) ? media.value.fit : 'contain'))
const coverBadge = computed(() => imagePreviewLabel({ aspect: '16/10', fit: coverFit.value, locked: true }))
const logoBadge = computed(() => imagePreviewLabel({ aspect: '1/1', fit: logoFit.value, locked: true }))
const coverRatio = computed(() => {
  const width = Number(media.value.width)
  const height = Number(media.value.height)
  return width > 0 && height > 0 ? width / height : undefined
})

function onCoverUploaded(size: { width: number; height: number }) {
  patchMedia({ width: size.width, height: size.height })
}
const types: { value: ProjectMediaType; label: string }[] = [
  { value: 'cover', label: 'Portada' },
  { value: 'logo', label: 'Logo' },
  { value: 'monogram', label: 'Monograma' },
]
/**
 * Keep the three alternative shapes while the editor is open. The saved
 * document still has one type; a save replaces the draft and clears the cache.
 */
const mediaCache = shallowRef(new Map<ProjectMediaType, Record<string, any>>())
watch(
  () => media.value,
  (value) => {
    if (toRaw(value) === lastEmitted) {
      lastEmitted = null
      return
    }
    lastEmitted = null
    mediaCache.value = new Map()
  },
)

function changeType(next: ProjectMediaType) {
  if (next === type.value) return
  const result = switchProjectMedia(media.value, next, mediaCache.value)
  mediaCache.value = result.cache
  setMedia(result.media)
}
</script>

<template>
  <div class="space-y-3" :data-media-type="type">
    <div class="admin-choice-row" role="group" aria-label="Tipo de medio">
      <button
        v-for="option in types"
        :key="option.value"
        type="button"
        class="admin-choice"
        :class="{ 'admin-choice--active': type === option.value }"
        :aria-pressed="type === option.value"
        @click="changeType(option.value)"
      >
        {{ option.label }}
      </button>
    </div>

    <p v-if="mediaCache.size" role="status" class="text-[12px] text-muted">Solo se guardará el tipo seleccionado.</p>

    <template v-if="type === 'cover'">
      <div class="admin-pair">
        <AdminMediaField
          label="Imagen para tema claro"
          scope="projects"
          :model-value="media.light ?? ''"
          required
          :error="errorFor(`${prefix}.light`)"
          preview-ratio="16 / 10"
          :preview-fit="coverFit"
          :preview-badge="coverBadge"
          :focus="media.focus"
          :zoom="media.zoom"
          editable-frame
          :intrinsic-width="media.width"
          :intrinsic-height="media.height"
          :recommended-width="1600"
          @update:model-value="patchMedia({ light: String($event) })"
          @uploaded="onCoverUploaded"
          @update:focus="patchMedia({ focus: $event })"
          @update:zoom="patchMedia({ zoom: $event })"
        />
        <AdminMediaField
          label="Imagen para tema oscuro"
          scope="projects"
          :model-value="media.dark ?? ''"
          required
          :error="errorFor(`${prefix}.dark`)"
          preview-ratio="16 / 10"
          :preview-fit="coverFit"
          :preview-badge="coverBadge"
          :focus="media.darkFocus ?? media.focus"
          :zoom="media.darkZoom ?? media.zoom"
          editable-frame
          :recommended-width="1600"
          :compare-ratio="coverRatio"
          @update:model-value="patchMedia({ dark: String($event) })"
          @update:focus="patchMedia({ darkFocus: $event })"
          @update:zoom="patchMedia({ darkZoom: $event })"
        />
      </div>
      <AdminAspectField
        model-value="16/10"
        :src="media.light ?? ''"
        :dark-src="media.dark ?? ''"
        :width="media.width"
        :height="media.height"
        :fit="coverFit"
        allow-fit
        fit-label="Ajuste de la portada"
        locked
        label="Proporción de la portada"
        @update:fit="patchMedia({ fit: $event })"
      />
      <div v-if="!altVisible" class="admin-detail-add admin-detail-add--compact">
        <span class="admin-detail-add__label">Añadir</span>
        <div class="admin-inline-fields">
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addAlt"><UiIcon name="plus" :size="12" /> Texto alternativo</button>
        </div>
      </div>
      <AdminDetailBlock v-else title="Texto alternativo de la portada" required :removable="false">
        <AdminLocalized label="Texto alternativo de la portada" hide-label :model-value="alt" placeholder="Describe la imagen" required :es-error="errorFor(`${prefix}.alt.es`)" :en-error="errorFor(`${prefix}.alt.en`)" :group-error="errorFor(`${prefix}.alt`)" @update:model-value="onAlt" />
      </AdminDetailBlock>
    </template>

    <template v-else-if="type === 'logo'">
      <AdminMediaField
        label="Archivo del logo"
        scope="projects"
        :model-value="media.src ?? ''"
        required
        :error="errorFor(`${prefix}.src`)"
        preview-ratio="1 / 1"
        :preview-fit="logoFit"
        :preview-badge="logoBadge"
        :focus="media.focus"
        :zoom="media.zoom"
        editable-frame
        :intrinsic-width="media.width"
        :intrinsic-height="media.height"
        frame-max-width="18rem"
        :recommended-width="384"
        @update:model-value="patchMedia({ src: String($event) })"
        @uploaded="patchMedia({ width: $event.width, height: $event.height })"
        @update:focus="patchMedia({ focus: $event })"
        @update:zoom="patchMedia({ zoom: $event })"
      />
      <AdminAspectField
        model-value="1/1"
        :src="media.src ?? ''"
        :width="media.width"
        :height="media.height"
        :fit="logoFit"
        allow-fit
        fit-label="Ajuste del logo"
        locked
        label="Proporción del logo"
        @update:fit="patchMedia({ fit: $event })"
      />
    </template>

    <template v-else>
      <AdminField class="admin-field-short" label="Iniciales del monograma" required :error="errorFor(`${prefix}.label`)" hint="Una o dos letras.">
        <AdminText :model-value="media.label ?? ''" :invalid="Boolean(errorFor(`${prefix}.label`))" @update:model-value="patchMedia({ label: String($event) })" />
      </AdminField>
    </template>
  </div>
</template>
