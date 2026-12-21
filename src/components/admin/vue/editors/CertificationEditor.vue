<script setup lang="ts">
import { useAdminDraft } from '@/components/admin/lib/draftModel'
import type { FieldErrors } from '@/components/admin/lib/validation'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminDatePicker from '../fields/AdminDatePicker.vue'

const props = defineProps<{
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()
const draft = useAdminDraft()

</script>

<template>
  <div>
    <AdminFormSection title="Certificación">
      <AdminField class="admin-field-title" label="Título" required :error="errorFor('title')">
        <AdminText :model-value="draft.title ?? ''" :invalid="Boolean(errorFor('title'))" @update:model-value="draft.title = String($event)" />
      </AdminField>
      <div class="admin-with-property">
        <AdminField label="Proveedor" required :error="errorFor('provider')">
          <AdminText :model-value="draft.provider ?? ''" :invalid="Boolean(errorFor('provider'))" @update:model-value="draft.provider = String($event)" />
        </AdminField>
        <AdminField label="Mes de emisión" required :error="errorFor('issuedMonth')">
          <AdminDatePicker
            :model-value="draft.issuedMonth ?? ''"
            precision="month"
            :invalid="Boolean(errorFor('issuedMonth'))"
            placeholder="Selecciona un mes"
            @update:model-value="draft.issuedMonth = String($event ?? '')"
          />
        </AdminField>
      </div>
    </AdminFormSection>
    <AdminFormSection title="Verificación">
      <AdminField class="admin-field-medium" label="ID de la credencial" required :error="errorFor('credentialId')">
        <AdminText :model-value="draft.credentialId ?? ''" placeholder="UC-…" mono :invalid="Boolean(errorFor('credentialId'))" @update:model-value="draft.credentialId = String($event)" />
      </AdminField>
      <AdminField label="Enlace de verificación" required :error="errorFor('href')">
        <AdminText :model-value="draft.href ?? ''" mono placeholder="https://…" :invalid="Boolean(errorFor('href'))" @update:model-value="draft.href = String($event)" />
      </AdminField>
    </AdminFormSection>
  </div>
</template>
