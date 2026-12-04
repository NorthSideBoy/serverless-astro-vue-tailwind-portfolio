<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
import { useAutoSlug } from '@/components/admin/lib/autoSlug'
import { slugCandidates } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminYearRange from '../fields/AdminYearRange.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

useAutoSlug('education', props.draft, props.creating)

const suggestedSlug = () => slugCandidates('education', props.draft)
</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Formación" hint="Título, institución y ubicación del programa.">
      <AdminField label="Identificador" required :error="errorFor('id')" :hint="creating ? (draft.id ? undefined : `Sugerencia: ${suggestedSlug() || 'sin título'}`) : 'El identificador no se puede cambiar.'">
        <AdminText :model-value="draft.id ?? ''" mono :disabled="!creating" :invalid="Boolean(errorFor('id'))" @update:model-value="draft.id = String($event)" />
      </AdminField>
      <AdminLocalized label="Título" :model-value="draft.title ?? { es: '', en: '' }" required :es-error="errorFor('title.es')" :en-error="errorFor('title.en')" @update:model-value="draft.title = $event" />
      <div class="grid gap-2 md:grid-cols-2">
        <AdminField label="Institución" required :error="errorFor('institution')">
          <AdminText :model-value="draft.institution ?? ''" :invalid="Boolean(errorFor('institution'))" @update:model-value="draft.institution = String($event)" />
        </AdminField>
        <AdminField label="Enlace de la institución" optional :error="errorFor('institutionHref')">
          <AdminText :model-value="draft.institutionHref ?? ''" mono placeholder="https://…" :invalid="Boolean(errorFor('institutionHref'))" @update:model-value="draft.institutionHref = String($event) || undefined" />
        </AdminField>
      </div>
      <AdminLocalized label="Ubicación" :model-value="draft.location ?? { es: '', en: '' }" required :es-error="errorFor('location.es')" :en-error="errorFor('location.en')" @update:model-value="draft.location = $event" />
    </AdminFormSection>

    <AdminFormSection index="02" title="Periodo y descripción" hint="Marca «en curso» si la formación sigue activa.">
      <AdminYearRange label="Periodo" required hint="El año de inicio es obligatorio; el año de fin puede quedar en «En curso»." :start-year="Number(draft.startYear ?? 0)" :end-year="draft.endYear ?? null" :error="errorFor('startYear') || errorFor('endYear')" @update:start-year="draft.startYear = $event" @update:end-year="draft.endYear = $event" />
      <AdminLocalized label="Descripción" :model-value="draft.description ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('description.es')" :en-error="errorFor('description.en')" @update:model-value="draft.description = $event" />
    </AdminFormSection>
  </div>
</template>
