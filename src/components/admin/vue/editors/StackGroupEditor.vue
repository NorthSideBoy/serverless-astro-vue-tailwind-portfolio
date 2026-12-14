<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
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


</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Grupo del stack">
      <AdminLocalized label="Nombre" :model-value="draft.name ?? { es: '', en: '' }" required :es-error="errorFor('name.es')" :en-error="errorFor('name.en')" @update:model-value="draft.name = $event" />
      <AdminLocalized label="Descripción" :model-value="draft.description ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('description.es')" :en-error="errorFor('description.en')" @update:model-value="draft.description = $event" />
    </AdminFormSection>
  </div>
</template>
