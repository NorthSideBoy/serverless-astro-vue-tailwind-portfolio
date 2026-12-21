<script setup lang="ts">
import { useAdminDraft } from '@/components/admin/lib/draftModel'
import { computed } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { adminModuleHref, adminRecordHref, type ModuleKey } from '@/components/admin/lib/collections'
import { useAdminStore } from '@/components/admin/lib/store'
import { technologiesInGroup } from '@/components/admin/lib/taxonomy'
import AdminFormSection from './AdminFormSection.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()
const draft = useAdminDraft()
const emit = defineEmits<{ navigate: [module: ModuleKey, id: string | null, creating: boolean, groupId?: string] }>()
const store = useAdminStore()

const members = computed(() => props.creating ? [] : technologiesInGroup(store.records.technologies, String(draft.id ?? '')))

function openTechnology(event: MouseEvent, id: string | null, creating = false) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('navigate', 'technologies', id, creating, creating ? String(draft.id) : undefined)
}

</script>

<template>
  <div>
    <AdminFormSection title="Grupo del stack">
      <AdminLocalized class="admin-field-title admin-field-medium" label="Nombre" :model-value="draft.name ?? { es: '', en: '' }" required :es-error="errorFor('name.es')" :en-error="errorFor('name.en')" @update:model-value="draft.name = $event" />
      <AdminLocalized label="Descripción" :model-value="draft.description ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('description.es')" :en-error="errorFor('description.en')" @update:model-value="draft.description = $event" />
    </AdminFormSection>
    <AdminFormSection :title="members.length ? `Tecnologías (${members.length})` : 'Tecnologías'">
      <p v-if="creating" class="text-[12px] text-muted">Guarda el grupo para vincular tecnologías.</p>
      <p v-else-if="store.states.technologies.status === 'idle' || store.states.technologies.status === 'loading'" class="text-[12px] text-muted" role="status">Cargando tecnologías…</p>
      <p v-else-if="store.states.technologies.status === 'error'" class="text-[12px] text-danger" role="alert">No se pudieron cargar las tecnologías vinculadas. Vuelve a cargar el panel para verlas.</p>
      <template v-else>
        <ul v-if="members.length" class="divide-y divide-line border-y border-line">
          <li v-for="member in members" :key="member.id">
            <a :href="adminRecordHref('technologies', member.id)" class="flex min-h-11 items-center justify-between gap-3 py-2 text-[13px] text-ink hover:text-soft focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-soft" @click="openTechnology($event, member.id)">
              <span class="min-w-0 truncate">{{ member.name }}</span>
              <span class="flex shrink-0 items-center gap-2">
                <span v-if="member.core" class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Principal</span>
                <UiIcon name="arrow-right" :size="12" class="text-muted" />
              </span>
            </a>
          </li>
        </ul>
        <p v-else class="text-[13px] text-muted">Sin tecnologías vinculadas.</p>
        <div class="flex flex-wrap gap-x-4 gap-y-2">
          <a :href="`${adminModuleHref('technologies')}&nuevo=1&grupo=${encodeURIComponent(String(draft.id))}`" class="text-[12px] text-soft underline underline-offset-2 hover:text-ink" @click="openTechnology($event, null, true)">Nueva tecnología en este grupo</a>
          <a :href="adminModuleHref('technologies')" class="text-[12px] text-soft underline underline-offset-2 hover:text-ink" @click="openTechnology($event, null)">Ver tecnologías</a>
        </div>
      </template>
    </AdminFormSection>
  </div>
</template>
