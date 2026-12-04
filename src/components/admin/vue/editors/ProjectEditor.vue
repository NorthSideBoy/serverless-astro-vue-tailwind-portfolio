<script setup lang="ts">
import type { FieldErrors } from '@/components/admin/lib/validation'
import { useAutoSlug } from '@/components/admin/lib/autoSlug'
import { slugCandidates } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'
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

useAutoSlug('projects', props.draft, props.creating)

const suggestedSlug = () => slugCandidates('projects', props.draft)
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
  <div class="space-y-3">
    <AdminFormSection index="01" title="Ficha" hint="Título, resumen y contexto.">
      <div class="grid gap-2 md:grid-cols-[minmax(0,1fr)_10rem]">
        <AdminField label="Identificador" required :error="errorFor('id')" :hint="creating ? (draft.id ? undefined : `Sugerencia: ${suggestedSlug() || 'sin título'}`) : 'El identificador no se puede cambiar.'">
          <AdminText :model-value="draft.id ?? ''" mono :disabled="!creating" :invalid="Boolean(errorFor('id'))" @update:model-value="draft.id = String($event)" />
        </AdminField>
        <AdminField label="Visibilidad" required :error="errorFor('visibility')">
          <AdminSelect :model-value="draft.visibility ?? 'public'" :options="visibilityOptions" @update:model-value="draft.visibility = $event" />
        </AdminField>
      </div>
      <AdminLocalized label="Título" :model-value="draft.title ?? { es: '', en: '' }" required :es-error="errorFor('title.es')" :en-error="errorFor('title.en')" @update:model-value="draft.title = $event" />
      <AdminLocalized label="Resumen" :model-value="draft.summary ?? { es: '', en: '' }" multiline :rows="3" required :es-error="errorFor('summary.es')" :en-error="errorFor('summary.en')" @update:model-value="draft.summary = $event" />
      <AdminLocalized label="Contexto" :model-value="draft.context ?? { es: '', en: '' }" required hint="Lugar o tipo de organización donde se desarrolló." :es-error="errorFor('context.es')" :en-error="errorFor('context.en')" @update:model-value="draft.context = $event" />
      <div class="grid gap-2 md:grid-cols-2">
        <AdminToggle :model-value="Boolean(draft.featured)" label="Proyecto destacado" hint="Aparece primero en el índice y en la portada." @update:model-value="draft.featured = $event" />
        <AdminToggle :model-value="Boolean(draft.collaboration)" label="Colaboración" hint="Indica que el proyecto se construyó en equipo." @update:model-value="draft.collaboration = $event" />
      </div>
    </AdminFormSection>

    <AdminFormSection index="02" title="Descripción larga" hint="Se usa en la ficha completa del proyecto." optional>
      <template v-if="draft.description">
        <AdminLocalized label="Descripción" :model-value="draft.description" multiline :rows="4" required :es-error="errorFor('description.es')" :en-error="errorFor('description.en')" @update:model-value="draft.description = $event" />
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('description')">Quitar descripción</button>
      </template>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('description')"><UiIcon name="plus" :size="12" /> Añadir descripción</button>
    </AdminFormSection>

    <AdminFormSection index="03" title="Medios" hint="Elige una opción: portada, logo o monograma.">
      <AdminMediaEditor :media="draft.media ?? (draft.media = { type: 'monogram', label: '' })" :error-for="errorFor" prefix="media" />
    </AdminFormSection>

    <AdminFormSection index="04" title="Stack" hint="Tecnologías que aparecen como etiquetas en la ficha.">
      <AdminTechPicker label="Tecnologías" :model-value="draft.tech ?? []" required :error="errorFor('tech')" @update:model-value="draft.tech = $event" />
    </AdminFormSection>

    <AdminFormSection index="05" title="Enlaces" hint="Código, demo o tienda. Si hay varios, marca uno como principal." optional>
      <AdminLinksEditor :links="draft.links ?? []" :error-for="errorFor" prefix="links" />
    </AdminFormSection>

    <AdminFormSection index="06" title="Relaciones" hint="Experiencias relacionadas con el proyecto." optional>
      <AdminRelationPicker label="Experiencias" collection="experience" :model-value="draft.experienceIds ?? []" hint="Añade las experiencias relacionadas." optional @update:model-value="draft.experienceIds = $event" />
    </AdminFormSection>

    <AdminFormSection index="07" title="Detalles editoriales" hint="Periodo, rol, plataformas, repositorios y extracto de código. Añade solo lo que necesites." optional>
      <div class="grid gap-2 md:grid-cols-2">
        <template v-if="draft.role">
          <AdminLocalized label="Rol" :model-value="draft.role" required :es-error="errorFor('role.es')" :en-error="errorFor('role.en')" @update:model-value="draft.role = $event" />
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end justify-self-start" @click="removeOptional('role')">Quitar rol</button>
        </template>
        <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm self-end justify-self-start" @click="addOptional('role')"><UiIcon name="plus" :size="12" /> Añadir rol</button>
        <template v-if="draft.period">
          <AdminLocalized label="Periodo" :model-value="draft.period" required :es-error="errorFor('period.es')" :en-error="errorFor('period.en')" @update:model-value="draft.period = $event" />
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end justify-self-start" @click="removeOptional('period')">Quitar periodo</button>
        </template>
        <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm self-end justify-self-start" @click="addOptional('period')"><UiIcon name="plus" :size="12" /> Añadir periodo</button>
      </div>

      <div class="grid gap-3 lg:grid-cols-2">
        <template v-if="draft.platforms">
          <div>
            <AdminListEditor label="Plataformas" :model-value="draft.platforms" placeholder="Web, Android, iOS…" add-label="Añadir plataforma" optional @update:model-value="draft.platforms = $event" />
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('platforms')">Quitar plataformas</button>
          </div>
        </template>
        <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm self-end justify-self-start" @click="addOptional('platforms')"><UiIcon name="plus" :size="12" /> Añadir plataformas</button>
        <template v-if="draft.repos">
          <div>
            <AdminListEditor label="Repositorios" :model-value="draft.repos" placeholder="nombre-del-repo" add-label="Añadir repositorio" optional @update:model-value="draft.repos = $event" />
            <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('repos')">Quitar repositorios</button>
          </div>
        </template>
        <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm self-end justify-self-start" @click="addOptional('repos')"><UiIcon name="plus" :size="12" /> Añadir repositorios</button>
      </div>

      <div class="grid gap-2 md:grid-cols-2">
        <template v-if="draft.meta !== undefined">
          <AdminField label="Metadato" requirement="conditional" requirement-detail="si lo añades" hint="Línea corta de contexto junto a repositorios.">
            <AdminText :model-value="draft.meta ?? ''" @update:model-value="draft.meta = String($event) || undefined" />
          </AdminField>
          <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm self-end justify-self-start" @click="removeOptional('meta')">Quitar metadato</button>
        </template>
        <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm self-end justify-self-start" @click="addOptional('meta')"><UiIcon name="plus" :size="12" /> Añadir metadato</button>
      </div>

      <template v-if="draft.code !== undefined">
        <AdminField label="Extracto de código" requirement="conditional" requirement-detail="si lo añades" :error="errorFor('code')">
          <textarea :value="draft.code ?? ''" rows="9" class="admin-control w-full font-mono text-[11.5px] leading-relaxed" spellcheck="false" @input="draft.code = ($event.target as HTMLTextAreaElement).value" />
        </AdminField>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="removeOptional('code')">Quitar extracto</button>
      </template>
      <button v-else type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="addOptional('code')"><UiIcon name="plus" :size="12" /> Añadir extracto de código</button>
    </AdminFormSection>
  </div>
</template>
