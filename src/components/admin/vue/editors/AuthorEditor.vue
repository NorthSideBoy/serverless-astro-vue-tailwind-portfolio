<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
import { useAutoSlug } from '@/components/admin/lib/autoSlug'
import { slugCandidates } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

useAutoSlug('authors', props.draft, props.creating)

function initialsFromName() {
  props.draft.initials = String(props.draft.name ?? '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part: string) => part[0] ?? '')
    .join('')
    .toUpperCase()
}

function addCta() {
  props.draft.cta = { href: '/', label: { es: '', en: '' } }
}
function removeCta() {
  delete props.draft.cta
}

const suggestedSlug = () => slugCandidates('authors', props.draft)
</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Firma" hint="Identidad que firma los artículos del blog.">
      <div class="grid gap-2 md:grid-cols-[minmax(0,1fr)_8rem_10rem]">
        <AdminField label="Nombre" required :error="errorFor('name')">
          <AdminText :model-value="draft.name ?? ''" :invalid="Boolean(errorFor('name'))" @update:model-value="draft.name = String($event)" />
        </AdminField>
        <AdminField label="Iniciales" required :error="errorFor('initials')">
          <AdminText :model-value="draft.initials ?? ''" :invalid="Boolean(errorFor('initials'))" @update:model-value="draft.initials = String($event)" />
        </AdminField>
        <div class="self-end pb-0.5">
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm w-full" @click="initialsFromName"><UiIcon name="pencil" :size="12" /> Generar iniciales</button>
        </div>
      </div>
      <AdminField label="Identificador" required :error="errorFor('id')" :hint="creating ? (draft.id ? 'Se usa como slug del autor.' : `Sugerencia: ${suggestedSlug() || 'sin título'}`) : 'El identificador no se puede cambiar después de crear el registro.'">
        <AdminText :model-value="draft.id ?? ''" mono :disabled="!creating" :invalid="Boolean(errorFor('id'))" @update:model-value="draft.id = String($event)" />
      </AdminField>
    </AdminFormSection>

    <AdminFormSection index="02" title="Nota biográfica" hint="Aparece al cierre de cada artículo.">
      <AdminLocalized label="Nota" :model-value="draft.note ?? { es: '', en: '' }" multiline :rows="4" required :es-error="errorFor('note.es')" :en-error="errorFor('note.en')" @update:model-value="draft.note = $event" />
    </AdminFormSection>

    <AdminFormSection index="03" title="Llamada a la acción" hint="Enlace local al cierre de la biografía." optional>
      <template v-if="draft.cta">
        <div class="grid gap-2 md:grid-cols-2">
          <AdminField label="Ruta local" required :error="errorFor('cta.href')">
            <AdminText :model-value="draft.cta.href ?? ''" mono placeholder="/contacto/" :invalid="Boolean(errorFor('cta.href'))" @update:model-value="draft.cta.href = String($event)" />
          </AdminField>
          <div class="flex items-end">
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeCta">Quitar llamada a la acción</button>
          </div>
        </div>
        <AdminLocalized label="Etiqueta" :model-value="draft.cta.label ?? { es: '', en: '' }" required :es-error="errorFor('cta.label.es')" :en-error="errorFor('cta.label.en')" @update:model-value="draft.cta.label = $event" />
      </template>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addCta"><UiIcon name="plus" :size="12" /> Añadir llamada a la acción</button>
    </AdminFormSection>
  </div>
</template>
