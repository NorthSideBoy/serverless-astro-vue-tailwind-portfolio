<script setup lang="ts">
import { computed } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { useAutoSlug } from '@/components/admin/lib/autoSlug'
import { slugCandidates } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminRequirementBadge from '../fields/AdminRequirementBadge.vue'
import AdminText from '../fields/AdminText.vue'
import AdminSelect from '../fields/AdminSelect.vue'
import AdminToggle from '../fields/AdminToggle.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminRelationPicker from '../fields/AdminRelationPicker.vue'
import AdminMediaField from '../fields/AdminMediaField.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

useAutoSlug('technologies', props.draft, props.creating)

const typeOptions = [
  { value: 'technology', label: 'Tecnología' },
  { value: 'concept', label: 'Concepto' },
]
const suggestedSlug = () => slugCandidates('technologies', props.draft)
const inStack = computed(() => Boolean(props.draft.stackGroupId))

const hover = computed(() => {
  if (!props.draft.hoverColor) props.draft.hoverColor = { dark: '#00a8f4', light: '#0068a8' }
  return props.draft.hoverColor as { dark: string; light: string }
})

function setType(value: string) {
  props.draft.type = value
  if (value === 'concept') {
    props.draft.stackGroupId = null
    delete props.draft.customIcon
    delete props.draft.hoverColor
  }
}

function setStackGroup(value: string | null) {
  props.draft.stackGroupId = value || null
  if (value) {
    props.draft.type = 'technology'
  } else {
    delete props.draft.customIcon
    delete props.draft.hoverColor
  }
}
</script>

<template>
  <div class="space-y-3">
    <AdminFormSection index="01" title="Identidad" hint="Nombre, tipo y enlace público de la tecnología o concepto.">
      <div class="grid gap-2 md:grid-cols-[minmax(0,1fr)_10rem]">
        <AdminField label="Identificador" required :error="errorFor('id')" :hint="creating ? (draft.id ? undefined : `Sugerencia: ${suggestedSlug() || 'sin nombre'}`) : 'El identificador no se puede cambiar.'">
          <AdminText :model-value="draft.id ?? ''" mono :disabled="!creating" :invalid="Boolean(errorFor('id'))" @update:model-value="draft.id = String($event)" />
        </AdminField>
        <AdminField label="Tipo" required :error="errorFor('type')">
          <AdminSelect :model-value="draft.type ?? 'concept'" :options="typeOptions" :invalid="Boolean(errorFor('type'))" @update:model-value="setType" />
        </AdminField>
      </div>
      <div class="grid gap-2 md:grid-cols-2">
        <AdminField label="Nombre" required :error="errorFor('name')">
          <AdminText :model-value="draft.name ?? ''" :invalid="Boolean(errorFor('name'))" @update:model-value="draft.name = String($event)" />
        </AdminField>
        <AdminField label="Enlace" :required="draft.type === 'technology'" :optional="draft.type !== 'technology'" :error="errorFor('href')" hint="Obligatorio para tecnologías; opcional para conceptos.">
          <AdminText :model-value="draft.href ?? ''" mono placeholder="https://…" :invalid="Boolean(errorFor('href'))" @update:model-value="draft.href = String($event) || undefined" />
        </AdminField>
      </div>
      <AdminLocalized label="Etiqueta" :model-value="draft.tag ?? { es: '', en: '' }" required :es-error="errorFor('tag.es')" :en-error="errorFor('tag.en')" @update:model-value="draft.tag = $event" />
    </AdminFormSection>

    <AdminFormSection index="02" title="Stack" hint="Solo las tecnologías del Stack necesitan icono, colores y grupo.">
      <AdminRelationPicker label="Grupo del stack" collection="stackGroups" :model-value="draft.stackGroupId ?? null" single optional hint="Sin grupo, solo aparece en fichas de proyecto." @update:model-value="setStackGroup" />
      <AdminToggle :model-value="Boolean(draft.core)" label="Tecnología principal" @update:model-value="draft.core = $event" />
      <p v-if="inStack" class="flex flex-wrap items-baseline gap-2 text-[11.5px] leading-relaxed text-muted">
        <AdminRequirementBadge requirement="required" detail="clave de icono o SVG propio" />
        <span>Para el Stack basta uno de los dos.</span>
      </p>
      <div v-if="inStack" class="grid gap-2 md:grid-cols-2">
        <AdminField label="Clave de icono" :error="errorFor('icon')" hint="Nombre del icono, por ejemplo typescript.">
          <AdminText :model-value="draft.icon ?? ''" mono placeholder="typescript" :invalid="Boolean(errorFor('icon'))" @update:model-value="draft.icon = String($event) || undefined" />
        </AdminField>
        <AdminMediaField label="Icono propio" kind="svg" scope="tech-icons" optional :model-value="draft.customIcon ?? ''" hint="SVG simple sin scripts ni estilos. Si existe, tiene prioridad." :error="errorFor('customIcon')" @update:model-value="draft.customIcon = String($event) || undefined" />
      </div>
      <div v-if="inStack" class="grid gap-2 md:grid-cols-2">
        <AdminField label="Hover oscuro" required :error="errorFor('hoverColor.dark')">
          <div class="flex items-center gap-2">
            <input type="color" :value="hover.dark" class="h-10 w-12 shrink-0 border border-line bg-sunken p-1" aria-label="Color de hover oscuro" @input="hover.dark = ($event.target as HTMLInputElement).value" />
            <AdminText :model-value="hover.dark" mono :invalid="Boolean(errorFor('hoverColor.dark'))" @update:model-value="hover.dark = String($event)" />
          </div>
        </AdminField>
        <AdminField label="Hover claro" required :error="errorFor('hoverColor.light')">
          <div class="flex items-center gap-2">
            <input type="color" :value="hover.light" class="h-10 w-12 shrink-0 border border-line bg-sunken p-1" aria-label="Color de hover claro" @input="hover.light = ($event.target as HTMLInputElement).value" />
            <AdminText :model-value="hover.light" mono :invalid="Boolean(errorFor('hoverColor.light'))" @update:model-value="hover.light = String($event)" />
          </div>
        </AdminField>
      </div>
      <p v-else class="text-[11.5px] leading-relaxed text-muted">
        <UiIcon name="circle-dot" :size="12" class="mr-1 inline text-muted" />Sin grupo, la tecnología se usa en fichas de proyecto y no aparece en el Stack.
      </p>
    </AdminFormSection>
  </div>
</template>
