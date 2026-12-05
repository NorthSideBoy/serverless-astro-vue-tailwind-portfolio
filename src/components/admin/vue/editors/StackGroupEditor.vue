<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
import { useAutoSlug } from '@/components/admin/lib/autoSlug'
import { slugCandidates } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

useAutoSlug('stackGroups', props.draft, props.creating)

const suggestedSlug = () => slugCandidates('stackGroups', props.draft)
</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Grupo del stack" hint="Agrupa tecnologías en la sección Stack.">
      <AdminField label="Identificador" required :error="errorFor('id')" :hint="creating ? (draft.id ? undefined : `Sugerencia: ${suggestedSlug() || 'sin nombre'}`) : 'El identificador no se puede cambiar.'">
        <AdminText :model-value="draft.id ?? ''" mono :disabled="!creating" :invalid="Boolean(errorFor('id'))" @update:model-value="draft.id = String($event)" />
      </AdminField>
      <AdminLocalized label="Nombre" :model-value="draft.name ?? { es: '', en: '' }" required :es-error="errorFor('name.es')" :en-error="errorFor('name.en')" @update:model-value="draft.name = $event" />
      <AdminLocalized label="Descripción" :model-value="draft.description ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('description.es')" :en-error="errorFor('description.en')" @update:model-value="draft.description = $event" />
    </AdminFormSection>
  </div>
</template>
