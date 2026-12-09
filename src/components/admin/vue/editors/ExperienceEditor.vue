<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
import { computed } from 'vue'
import { useAutoSlug } from '@/components/admin/lib/autoSlug'
import { slugCandidates } from '@/components/admin/lib/factories'
import { languageLabel, useAdminLocale } from '@/components/admin/lib/locale'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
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

const { locale } = useAdminLocale()
const suggestedSlug = () => slugCandidates('experience', props.draft)
const bullets = computed(() => {
  props.draft.bullets ??= { es: [''], en: [''] }
  const current = props.draft.bullets[locale.value]
  if (!Array.isArray(current)) props.draft.bullets[locale.value] = ['']
  return props.draft.bullets[locale.value] as string[]
})
const bulletsLabel = computed(() => `Logros · ${languageLabel(locale.value)}`)
const bulletsPlaceholder = computed(() => locale.value === 'es'
  ? 'Resultado medible o responsabilidad'
  : 'Measurable outcome or responsibility')

function setBullets(next: string[]) {
  props.draft.bullets ??= { es: [''], en: [''] }
  props.draft.bullets[locale.value] = next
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
    </AdminFormSection>

    <AdminFormSection index="02" title="Periodo" hint="El periodo se calcula a partir de los meses; no se escribe a mano.">
      <AdminMonthRange label="Periodo" required hint="El mes de inicio es obligatorio; deja el fin en «Actualidad» si sigue en curso." :start-month="draft.startMonth ?? ''" :end-month="draft.endMonth ?? null" :error="errorFor('startMonth') || errorFor('endMonth')" @update:start-month="draft.startMonth = $event" @update:end-month="draft.endMonth = $event" />
    </AdminFormSection>

    <AdminFormSection index="03" title="Resumen y logros" hint="El resumen abre la entrada; los logros se muestran como lista.">
      <AdminLocalized label="Resumen" :model-value="draft.summary ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('summary.es')" :en-error="errorFor('summary.en')" @update:model-value="draft.summary = $event" />
      <AdminListEditor :label="bulletsLabel" :model-value="bullets" :placeholder="bulletsPlaceholder" add-label="Añadir logro" required :error="errorFor(`bullets.${locale}`)" @update:model-value="setBullets" />
    </AdminFormSection>

    <AdminFormSection index="04" title="Tecnologías" hint="Tecnologías que aparecen en la entrada.">
      <AdminTechPicker label="Tecnologías" :model-value="draft.tech ?? []" required :error="errorFor('tech')" @update:model-value="draft.tech = $event" />
    </AdminFormSection>
  </div>
</template>
