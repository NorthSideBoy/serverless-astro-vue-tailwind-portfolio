<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
import { useAutoSlug } from '@/components/admin/lib/autoSlug'
import { slugCandidates } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

useAutoSlug('certifications', props.draft, props.creating)

const suggestedSlug = () => slugCandidates('certifications', props.draft)
</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Credencial" hint="El identificador también se muestra como ID de la credencial.">
      <AdminField label="Identificador" required :error="errorFor('id')" :hint="creating ? (draft.id ? undefined : `Sugerencia: ${suggestedSlug() || 'sin título'}`) : 'El identificador no se puede cambiar.'">
        <AdminText :model-value="draft.id ?? ''" mono :disabled="!creating" :invalid="Boolean(errorFor('id'))" @update:model-value="draft.id = String($event)" />
      </AdminField>
      <AdminField label="Título" required :error="errorFor('title')">
        <AdminText :model-value="draft.title ?? ''" :invalid="Boolean(errorFor('title'))" @update:model-value="draft.title = String($event)" />
      </AdminField>
      <div class="grid gap-2 md:grid-cols-2">
        <AdminField label="Proveedor" required :error="errorFor('provider')">
          <AdminText :model-value="draft.provider ?? ''" :invalid="Boolean(errorFor('provider'))" @update:model-value="draft.provider = String($event)" />
        </AdminField>
        <AdminField label="Mes de emisión" required :error="errorFor('issuedMonth')">
          <input type="month" class="admin-control w-full text-[13px]" :class="errorFor('issuedMonth') ? 'admin-control--invalid' : ''" :value="draft.issuedMonth ?? ''" @input="draft.issuedMonth = ($event.target as HTMLInputElement).value" />
        </AdminField>
      </div>
      <AdminField label="Enlace de verificación" required :error="errorFor('href')">
        <AdminText :model-value="draft.href ?? ''" mono placeholder="https://…" :invalid="Boolean(errorFor('href'))" @update:model-value="draft.href = String($event)" />
      </AdminField>
    </AdminFormSection>
  </div>
</template>
