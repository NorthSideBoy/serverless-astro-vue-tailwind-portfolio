<script setup lang="ts">
import { useAdminDraft } from '@/components/admin/lib/draftModel'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { computed } from 'vue'
import { languageLabel, useAdminLocale } from '@/components/admin/lib/locale'
import { useAdminStore } from '@/components/admin/lib/store'
import { adminRecordHref, type ModuleKey } from '@/components/admin/lib/collections'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminListEditor from '../fields/AdminListEditor.vue'
import AdminPeriod from '../fields/AdminPeriod.vue'
import AdminTechPicker from '../fields/AdminTechPicker.vue'

const props = defineProps<{
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()
const draft = useAdminDraft()
const emit = defineEmits<{ navigate: [module: ModuleKey, id: string | null, creating: boolean] }>()
const store = useAdminStore()
const usages = computed(() => props.creating ? [] : store.usesOf('experience', String(draft.id ?? '')))

function openUsage(event: MouseEvent, module: ModuleKey, id: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('navigate', module, id, false)
}

const { locale } = useAdminLocale()
const bullets = computed(() => {
  const group = draft.bullets
  if (!group || typeof group !== 'object' || Array.isArray(group)) return []
  const current = group[locale.value]
  return Array.isArray(current) ? current as string[] : []
})
const bulletsLabel = computed(() => `Logros · ${languageLabel(locale.value)}`)
const bulletsPlaceholder = computed(() => locale.value === 'es'
  ? 'Resultado medible o responsabilidad'
  : 'Measurable outcome or responsibility')

function setBullets(next: string[]) {
  if (!draft.bullets || typeof draft.bullets !== 'object' || Array.isArray(draft.bullets)) {
    draft.bullets = { es: [''], en: [''] }
  }
  draft.bullets[locale.value] = next
}
</script>

<template>
  <div>
    <AdminFormSection title="Puesto">
      <div class="admin-pair">
        <AdminField label="Organización" required :error="errorFor('org')">
          <AdminText :model-value="draft.org ?? ''" :invalid="Boolean(errorFor('org'))" @update:model-value="draft.org = String($event)" />
        </AdminField>
        <AdminField label="Cargo" required :error="errorFor('role')">
          <AdminText :model-value="draft.role ?? ''" :invalid="Boolean(errorFor('role'))" @update:model-value="draft.role = String($event)" />
        </AdminField>
      </div>
      <AdminLocalized class="admin-field-medium" label="Ubicación" :model-value="draft.location ?? { es: '', en: '' }" required :es-error="errorFor('location.es')" :en-error="errorFor('location.en')" @update:model-value="draft.location = $event" />
      <AdminPeriod v-model:start="draft.startMonth" v-model:end="draft.endMonth" unit="month" ongoing-label="Trabajo aquí actualmente" :start-error="errorFor('startMonth')" :end-error="errorFor('endMonth')" />
    </AdminFormSection>

    <AdminFormSection title="Trayectoria">
      <AdminLocalized label="Resumen" :model-value="draft.summary ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('summary.es')" :en-error="errorFor('summary.en')" @update:model-value="draft.summary = $event" />
      <AdminListEditor :label="bulletsLabel" :model-value="bullets" :placeholder="bulletsPlaceholder" add-label="Añadir logro" required :error="errorFor(`bullets.${locale}`)" :item-error="i => errorFor(`bullets.${locale}.${i}`)" @update:model-value="setBullets" />
      <AdminTechPicker label="Tecnologías" :model-value="draft.tech ?? []" required :error="errorFor('tech')" @update:model-value="draft.tech = $event" />
    </AdminFormSection>

    <AdminFormSection v-if="!creating" title="Dónde se usa">
      <p v-if="!usages.length" class="text-[13px] text-muted">Sin proyectos ni reseñas vinculadas.</p>
      <ul v-else class="divide-y divide-line border-y border-line">
        <li v-for="usage in usages" :key="`${usage.module}:${usage.id}`">
          <a
            :href="adminRecordHref(usage.module, usage.id)"
            class="flex min-h-11 items-center justify-between gap-3 py-2 text-[13px] text-ink hover:text-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soft"
            @click="openUsage($event, usage.module, usage.id)"
          >
            <span class="min-w-0 truncate">{{ usage.label }}</span>
            <span class="flex shrink-0 items-center gap-1.5 text-[12px] text-muted">{{ usage.detail }} <UiIcon name="arrow-right" :size="12" /></span>
          </a>
        </li>
      </ul>
    </AdminFormSection>
  </div>
</template>
