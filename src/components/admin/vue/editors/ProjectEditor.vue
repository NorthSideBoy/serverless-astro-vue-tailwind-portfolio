<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
import AdminFormSection from './AdminFormSection.vue'
import AdminSectionLinks from './AdminSectionLinks.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminSelect from '../fields/AdminSelect.vue'
import AdminToggle from '../fields/AdminToggle.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminListEditor from '../fields/AdminListEditor.vue'
import AdminRelationPicker from '../fields/AdminRelationPicker.vue'
import AdminTechPicker from '../fields/AdminTechPicker.vue'
import AdminMediaEditor from '../fields/AdminMediaEditor.vue'
import AdminLinksEditor from '../fields/AdminLinksEditor.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  draft: Record<string, any>
  creating: boolean
  errors: FieldErrors
  errorFor: (path: string) => string
}>()

const visibilityOptions = [
  { value: 'public', label: 'Público' },
  { value: 'private', label: 'Privado' },
]

function addOptional(key: 'description' | 'role' | 'period' | 'platforms' | 'repos' | 'code' | 'meta') {
  if (key === 'platforms' || key === 'repos') props.draft[key] = ['']
  else if (key === 'code' || key === 'meta') props.draft[key] = ''
  else props.draft[key] = { es: '', en: '' }
}

function removeOptional(key: 'description' | 'role' | 'period' | 'platforms' | 'repos' | 'code' | 'meta') {
  delete props.draft[key]
}
</script>

<template>
  <div>
    <AdminSectionLinks :sections="{ project: 'Proyecto', presentation: 'Presentación', links: 'Enlaces', details: 'Detalles' }" />
    <AdminFormSection id="project" aria-label="Proyecto" tabindex="-1" title="Información del proyecto">
      <div class="admin-with-property">
        <AdminLocalized class="admin-field-title" label="Título" :model-value="draft.title ?? { es: '', en: '' }" required :es-error="errorFor('title.es')" :en-error="errorFor('title.en')" @update:model-value="draft.title = $event" />
        <AdminField class="admin-field-select" label="Visibilidad" required :error="errorFor('visibility')">
          <AdminSelect :model-value="draft.visibility ?? 'public'" :options="visibilityOptions" @update:model-value="draft.visibility = $event" />
        </AdminField>
      </div>
      <AdminLocalized label="Resumen" :model-value="draft.summary ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('summary.es')" :en-error="errorFor('summary.en')" @update:model-value="draft.summary = $event" />
      <div class="admin-pair">
        <AdminLocalized label="Contexto" :model-value="draft.context ?? { es: '', en: '' }" required hint="Lugar o tipo de organización donde se desarrolló." :es-error="errorFor('context.es')" :en-error="errorFor('context.en')" @update:model-value="draft.context = $event" />
        <div class="admin-properties">
          <AdminToggle :model-value="Boolean(draft.featured)" label="Destacado" @update:model-value="draft.featured = $event" />
          <AdminToggle :model-value="Boolean(draft.collaboration)" label="Colaboración" @update:model-value="draft.collaboration = $event" />
        </div>
      </div>
      <template v-if="draft.description">
        <AdminLocalized label="Descripción" :model-value="draft.description" multiline :rows="4" required :es-error="errorFor('description.es')" :en-error="errorFor('description.en')" @update:model-value="draft.description = $event" />
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('description')">Quitar descripción</button>
      </template>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('description')"><UiIcon name="plus" :size="12" /> Añadir descripción</button>
    </AdminFormSection>

    <AdminFormSection id="presentation" tabindex="-1" title="Presentación">
      <AdminMediaEditor :media="draft.media ?? (draft.media = { type: 'monogram', label: '' })" :error-for="errorFor" prefix="media" />
    </AdminFormSection>

    <AdminFormSection title="Tecnologías y experiencia">
      <AdminTechPicker label="Tecnologías" :model-value="draft.tech ?? []" required :error="errorFor('tech')" @update:model-value="draft.tech = $event" />
      <AdminRelationPicker label="Experiencias" collection="experience" optional :error="errorFor('experienceIds')" :model-value="draft.experienceIds ?? []" @update:model-value="draft.experienceIds = $event" />
    </AdminFormSection>

    <AdminFormSection id="links" tabindex="-1" title="Enlaces" :hint="draft.links?.length > 1 ? 'Si hay varios, marca uno como principal.' : ''" optional>
      <AdminLinksEditor :links="draft.links ?? []" :error-for="errorFor" prefix="links" />
    </AdminFormSection>

    <AdminFormSection id="details" tabindex="-1" title="Detalles" optional>
      <div class="admin-inline-fields">
        <button v-if="!draft.role" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('role')"><UiIcon name="plus" :size="12" /> Rol</button>
        <button v-if="!draft.period" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('period')"><UiIcon name="plus" :size="12" /> Periodo</button>
        <button v-if="!draft.platforms" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('platforms')"><UiIcon name="plus" :size="12" /> Plataformas</button>
        <button v-if="!draft.repos" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('repos')"><UiIcon name="plus" :size="12" /> Repositorios</button>
        <button v-if="draft.meta === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('meta')"><UiIcon name="plus" :size="12" /> Metadato</button>
        <button v-if="draft.code === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('code')"><UiIcon name="plus" :size="12" /> Código</button>
      </div>
      <div v-if="draft.role || draft.period" class="admin-pair">
        <div v-if="draft.role">
          <AdminLocalized label="Rol" :model-value="draft.role" required :es-error="errorFor('role.es')" :en-error="errorFor('role.en')" @update:model-value="draft.role = $event" />
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end justify-self-start" @click="removeOptional('role')">Quitar rol</button>
        </div>
        <div v-if="draft.period">
          <AdminLocalized label="Periodo" :model-value="draft.period" required :es-error="errorFor('period.es')" :en-error="errorFor('period.en')" @update:model-value="draft.period = $event" />
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end justify-self-start" @click="removeOptional('period')">Quitar periodo</button>
        </div>
      </div>

      <div v-if="draft.platforms || draft.repos" class="admin-pair">
        <template v-if="draft.platforms">
          <div>
            <AdminListEditor label="Plataformas" :model-value="draft.platforms" :error="errorFor('platforms')" :item-error="i => errorFor(`platforms.${i}`)" placeholder="Web, Android, iOS…" add-label="Añadir plataforma" @update:model-value="draft.platforms = $event" />
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('platforms')">Quitar plataformas</button>
          </div>
        </template>
        <template v-if="draft.repos">
          <div>
            <AdminListEditor label="Repositorios" :model-value="draft.repos" :error="errorFor('repos')" :item-error="i => errorFor(`repos.${i}`)" placeholder="nombre-del-repo" add-label="Añadir repositorio" @update:model-value="draft.repos = $event" />
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('repos')">Quitar repositorios</button>
          </div>
        </template>
      </div>

      <div v-if="draft.meta !== undefined">
        <AdminField label="Metadato" hint="Texto junto a los repositorios." :error="errorFor('meta')">
          <AdminText :model-value="draft.meta ?? ''" @update:model-value="draft.meta = String($event)" />
        </AdminField>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('meta')">Quitar metadato</button>
      </div>

      <template v-if="draft.code !== undefined">
        <AdminField label="Extracto de código" required :error="errorFor('code')">
          <textarea :value="draft.code ?? ''" rows="9" class="admin-control w-full font-mono text-[12px] leading-relaxed" spellcheck="false" @input="draft.code = ($event.target as HTMLTextAreaElement).value" />
        </AdminField>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('code')">Quitar extracto</button>
      </template>
    </AdminFormSection>
  </div>
</template>
