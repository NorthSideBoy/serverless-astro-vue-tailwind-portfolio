<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
import { useAutoSlug } from '@/components/admin/lib/autoSlug'
import { slugCandidates } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminToggle from '../fields/AdminToggle.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminListEditor from '../fields/AdminListEditor.vue'
import AdminMonthRange from '../fields/AdminMonthRange.vue'
import AdminTechPicker from '../fields/AdminTechPicker.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

useAutoSlug('experience', props.draft, props.creating)

const suggestedSlug = () => slugCandidates('experience', props.draft)
const bulletsEs = () => {
  props.draft.bullets ??= { es: [''], en: [''] }
  if (!Array.isArray(props.draft.bullets.es)) props.draft.bullets.es = ['']
  return props.draft.bullets.es as string[]
}
const bulletsEn = () => {
  props.draft.bullets ??= { es: [''], en: [''] }
  if (!Array.isArray(props.draft.bullets.en)) props.draft.bullets.en = ['']
  return props.draft.bullets.en as string[]
}
</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Puesto" hint="Organización, rol y ubicación tal como aparecen en el historial.">
      <AdminField label="Identificador" required :error="errorFor('id')" :hint="creating ? (draft.id ? undefined : `Sugerencia: ${suggestedSlug() || 'sin organización'}`) : 'El identificador no se puede cambiar.'">
        <AdminText :model-value="draft.id ?? ''" mono :disabled="!creating" :invalid="Boolean(errorFor('id'))" @update:model-value="draft.id = String($event)" />
      </AdminField>
      <div class="grid gap-2 md:grid-cols-2">
        <AdminField label="Organización" required :error="errorFor('org')">
          <AdminText :model-value="draft.org ?? ''" :invalid="Boolean(errorFor('org'))" @update:model-value="draft.org = String($event)" />
        </AdminField>
        <AdminField label="Rol" required :error="errorFor('role')">
          <AdminText :model-value="draft.role ?? ''" :invalid="Boolean(errorFor('role'))" @update:model-value="draft.role = String($event)" />
        </AdminField>
      </div>
      <AdminLocalized label="Ubicación" :model-value="draft.location ?? { es: '', en: '' }" required :es-error="errorFor('location.es')" :en-error="errorFor('location.en')" @update:model-value="draft.location = $event" />
      <AdminToggle :model-value="Boolean(draft.highlight)" label="Puesto destacado" hint="Aparece destacado en la trayectoria." @update:model-value="draft.highlight = $event" />
    </AdminFormSection>

    <AdminFormSection index="02" title="Periodo" hint="El periodo se calcula a partir de los meses; no se escribe a mano.">
      <AdminMonthRange label="Periodo" required hint="El mes de inicio es obligatorio; deja el fin en «Actualidad» si sigue en curso." :start-month="draft.startMonth ?? ''" :end-month="draft.endMonth ?? null" :error="errorFor('startMonth') || errorFor('endMonth')" @update:start-month="draft.startMonth = $event" @update:end-month="draft.endMonth = $event" />
    </AdminFormSection>

    <AdminFormSection index="03" title="Resumen y logros" hint="El resumen abre la entrada; los logros se muestran como lista.">
      <AdminLocalized label="Resumen" :model-value="draft.summary ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('summary.es')" :en-error="errorFor('summary.en')" @update:model-value="draft.summary = $event" />
      <div class="grid gap-3 lg:grid-cols-2">
        <AdminListEditor label="Logros ES" :model-value="bulletsEs()" add-label="Añadir logro" placeholder="Resultado medible o responsabilidad" required :error="errorFor('bullets.es')" @update:model-value="draft.bullets.es = $event" />
        <AdminListEditor label="Logros EN" :model-value="bulletsEn()" add-label="Añadir logro" placeholder="Measurable outcome or responsibility" required :error="errorFor('bullets.en')" @update:model-value="draft.bullets.en = $event" />
      </div>
    </AdminFormSection>

    <AdminFormSection index="04" title="Tecnologías" hint="Tecnologías que aparecen en la entrada.">
      <AdminTechPicker label="Tecnologías" :model-value="draft.tech ?? []" required :error="errorFor('tech')" @update:model-value="draft.tech = $event" />
    </AdminFormSection>
  </div>
</template>
