<script setup lang="ts">
import { computed } from 'vue'
import type { FieldErrors } from '@/components/admin/lib/validation'
import { currentMonth } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'
import AdminDetailBlock from './AdminDetailBlock.vue'
import AdminSectionLinks from './AdminSectionLinks.vue'
import AdminField from '../fields/AdminField.vue'
import AdminText from '../fields/AdminText.vue'
import AdminSelect from '../fields/AdminSelect.vue'
import AdminToggle from '../fields/AdminToggle.vue'
import AdminLocalized from '../fields/AdminLocalized.vue'
import AdminPeriod from '../fields/AdminPeriod.vue'
import AdminListEditor from '../fields/AdminListEditor.vue'
import AdminRelationPicker from '../fields/AdminRelationPicker.vue'
import AdminTechPicker from '../fields/AdminTechPicker.vue'
import AdminMediaEditor from '../fields/AdminMediaEditor.vue'
import AdminLinksEditor from '../fields/AdminLinksEditor.vue'
import AdminReposEditor from '../fields/AdminReposEditor.vue'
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

const periodActive = computed(() => props.draft.startMonth !== undefined || props.draft.endMonth !== undefined)
const isPrivate = computed(() => props.draft.visibility === 'private')
const hasAddableDetails = computed(
  () =>
    !props.draft.role ||
    !periodActive.value ||
    !props.draft.platforms ||
    (!isPrivate.value && !props.draft.repos) ||
    props.draft.meta === undefined ||
    props.draft.code === undefined,
)
const hasDetails = computed(
  () =>
    Boolean(props.draft.role) ||
    periodActive.value ||
    Boolean(props.draft.platforms) ||
    props.draft.repos !== undefined ||
    props.draft.meta !== undefined ||
    props.draft.code !== undefined,
)

function addOptional(key: 'description' | 'role' | 'platforms' | 'code' | 'meta') {
  if (key === 'platforms') props.draft[key] = ['']
  else if (key === 'code' || key === 'meta') props.draft[key] = ''
  else props.draft[key] = { es: '', en: '' }
}

function removeOptional(key: 'description' | 'role' | 'platforms' | 'repos' | 'code' | 'meta') {
  delete props.draft[key]
}

function addRepos() {
  props.draft.repos = [{ name: '', href: '' }]
}

function addPeriod() {
  props.draft.startMonth = currentMonth()
  props.draft.endMonth = currentMonth()
}

function removePeriod() {
  delete props.draft.startMonth
  delete props.draft.endMonth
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

    <AdminFormSection id="links" tabindex="-1" title="Enlaces" :hint="draft.links?.length > 1 ? 'El orden define cómo aparecen los enlaces.' : ''" optional>
      <AdminLinksEditor :links="draft.links ?? []" :error-for="errorFor" prefix="links" />
    </AdminFormSection>

    <AdminFormSection id="details" tabindex="-1" title="Detalles" optional>
      <div v-if="hasAddableDetails" class="admin-detail-add">
        <p class="admin-section-label">Añadir detalle</p>
        <div class="admin-inline-fields">
          <button v-if="!draft.role" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('role')"><UiIcon name="plus" :size="12" /> Rol</button>
          <button v-if="!periodActive" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addPeriod"><UiIcon name="plus" :size="12" /> Periodo</button>
          <button v-if="!draft.platforms" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('platforms')"><UiIcon name="plus" :size="12" /> Plataformas</button>
          <button v-if="!isPrivate && !draft.repos" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addRepos"><UiIcon name="plus" :size="12" /> Repositorios</button>
          <button v-if="draft.meta === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('meta')"><UiIcon name="plus" :size="12" /> Metadato</button>
          <button v-if="draft.code === undefined" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('code')"><UiIcon name="plus" :size="12" /> Código</button>
        </div>
      </div>

      <div v-if="hasDetails" class="admin-details">
        <AdminDetailBlock v-if="draft.role" title="Rol" remove-label="Quitar rol" required @remove="removeOptional('role')">
          <AdminLocalized label="Rol" hide-label :model-value="draft.role" required :es-error="errorFor('role.es')" :en-error="errorFor('role.en')" @update:model-value="draft.role = $event" />
        </AdminDetailBlock>

        <AdminDetailBlock v-if="periodActive" title="Periodo" remove-label="Quitar periodo" @remove="removePeriod">
          <AdminPeriod v-model:start="draft.startMonth" v-model:end="draft.endMonth" unit="month" ongoing-label="En curso" :start-error="errorFor('startMonth')" :end-error="errorFor('endMonth')" />
        </AdminDetailBlock>

        <AdminDetailBlock v-if="draft.platforms" title="Plataformas" remove-label="Quitar plataformas" @remove="removeOptional('platforms')">
          <AdminListEditor label="Plataformas" hide-label :model-value="draft.platforms" :error="errorFor('platforms')" :item-error="i => errorFor(`platforms.${i}`)" placeholder="Web, Android, iOS…" add-label="Añadir plataforma" @update:model-value="draft.platforms = $event" />
        </AdminDetailBlock>

        <AdminDetailBlock v-if="!isPrivate && draft.repos" title="Repositorios" remove-label="Quitar repositorios" @remove="removeOptional('repos')">
          <AdminReposEditor :repos="draft.repos" :error-for="errorFor" prefix="repos" />
        </AdminDetailBlock>
        <AdminDetailBlock v-else-if="isPrivate && draft.repos !== undefined" title="Repositorios" remove-label="Quitar repositorios" @remove="removeOptional('repos')">
          <div
            class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] leading-relaxed text-danger"
            role="status"
            data-private-repositories-notice
          >
            <p>Este proyecto es privado y aún conserva repositorios. Quítalos para poder guardar.</p>
            <p v-if="errorFor('repos')" class="mt-1" role="alert">{{ errorFor('repos') }}</p>
          </div>
        </AdminDetailBlock>

        <AdminDetailBlock v-if="draft.meta !== undefined" title="Metadato" remove-label="Quitar metadato" @remove="removeOptional('meta')">
          <AdminField label="Metadato" hide-label hint="Texto junto a los repositorios." :error="errorFor('meta')">
            <AdminText :model-value="draft.meta ?? ''" @update:model-value="draft.meta = String($event)" />
          </AdminField>
        </AdminDetailBlock>

        <AdminDetailBlock v-if="draft.code !== undefined" title="Extracto de código" remove-label="Quitar extracto" required @remove="removeOptional('code')">
          <AdminField label="Extracto de código" hide-label required :error="errorFor('code')">
            <textarea :value="draft.code ?? ''" rows="9" class="admin-control w-full font-mono text-[12px] leading-relaxed" spellcheck="false" @input="draft.code = ($event.target as HTMLTextAreaElement).value" />
          </AdminField>
        </AdminDetailBlock>
      </div>
    </AdminFormSection>
  </div>
</template>
