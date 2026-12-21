<script setup lang="ts">
import { useAdminDraft } from '@/components/admin/lib/draftModel'
import type { FieldErrors } from '@/components/admin/lib/validation'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminPeriod from '../fields/AdminPeriod.vue'

const props = defineProps<{
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()
const draft = useAdminDraft()

</script>

<template>
  <div>
    <AdminFormSection title="Formación">
      <AdminLocalized class="admin-field-title" label="Título" :model-value="draft.title ?? { es: '', en: '' }" required :es-error="errorFor('title.es')" :en-error="errorFor('title.en')" @update:model-value="draft.title = $event" />
      <div class="admin-pair">
        <AdminField label="Institución" required :error="errorFor('institution')">
          <AdminText :model-value="draft.institution ?? ''" :invalid="Boolean(errorFor('institution'))" @update:model-value="draft.institution = String($event)" />
        </AdminField>
        <AdminLocalized label="Ubicación" :model-value="draft.location ?? { es: '', en: '' }" required :es-error="errorFor('location.es')" :en-error="errorFor('location.en')" @update:model-value="draft.location = $event" />
      </div>
      <AdminField label="Enlace de la institución" optional :error="errorFor('institutionHref')">
          <AdminText :model-value="draft.institutionHref ?? ''" mono placeholder="https://…" :invalid="Boolean(errorFor('institutionHref'))" @update:model-value="draft.institutionHref = String($event) || undefined" />
      </AdminField>
      <AdminPeriod v-model:start="draft.startYear" v-model:end="draft.endYear" unit="year" :start-error="errorFor('startYear')" :end-error="errorFor('endYear')" />
      <AdminLocalized label="Descripción" :model-value="draft.description ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('description.es')" :en-error="errorFor('description.en')" @update:model-value="draft.description = $event" />
    </AdminFormSection>
  </div>
</template>
