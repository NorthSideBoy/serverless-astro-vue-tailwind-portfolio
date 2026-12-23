<script setup lang="ts">
import { computed } from 'vue'
import type { SectionId } from '@/data/schemas/siteSection'
import type { CollectionName } from '@/data/schemas/registry'
import { homeProjectSubset } from '@/data/projects'
import { useAdminStore } from '@/components/admin/lib/store'
import { useAdminLocale } from '@/components/admin/lib/locale'
import { asRecord } from '@/components/admin/lib/shared'
import { collectionConfigs } from '@/components/admin/lib/collections'
import { recordHeading } from '@/components/admin/lib/factories'
import AdminFormSection from './AdminFormSection.vue'

const props = defineProps<{ section: SectionId }>()
defineEmits<{ navigate: [module: CollectionName, id: string | null] }>()
const store = useAdminStore()
const { locale } = useAdminLocale()
const sources: Partial<Record<SectionId, CollectionName[]>> = {
  hero: ['siteSettings'], about: ['siteSettings'], contact: ['siteSettings'],
  stack: ['stackGroups', 'technologies'], experience: ['experience'], projects: ['projects'],
  education: ['education'], certifications: ['certifications'], reviews: ['reviews'], blog: ['articles'],
}
const hints: Partial<Record<SectionId, string>> = {
  hero: 'Identidad, cargo, disponibilidad y ubicación de la portada.',
  about: 'Identidad, ubicación y año de inicio de la portada.',
  contact: 'El correo, WhatsApp y las redes sociales se gestionan en Ajustes.',
  projects: 'Se muestran los destacados y hasta cinco proyectos adicionales.',
  blog: 'Hasta tres artículos publicados en este idioma. Se priorizan los destacados.',
  reviews: 'Solo se muestran las reseñas aprobadas.',
}
const groups = computed(() => (sources[props.section] ?? []).map(module => {
  let rows = [...store.records[module]].sort((a,b) => Number(a.data.order) - Number(b.data.order))
  if (module === 'projects') {
    rows = homeProjectSubset(rows.map(row => ({ ...row, featured: !!row.data.featured })))
  } else if (module === 'articles') {
    const today = new Date().toISOString().slice(0, 10)
    rows = rows.filter(({ data }) => data.status === 'published' && asRecord(data.translations)[locale.value]
      && (!data.scheduledFor || String(data.scheduledFor) <= today))
      .sort((a,b) => Number(!!b.data.featured) - Number(!!a.data.featured)
        || String(b.data.publishedAt).localeCompare(String(a.data.publishedAt))).slice(0,3)
  } else if (module === 'reviews') rows = rows.filter(row => row.data.approved)
  else if (module === 'technologies') rows = rows.filter(row => row.data.stackGroupId)
  return { module, rows, label: collectionConfigs[module].label }
}))
</script>

<template>
  <AdminFormSection v-if="groups.length" title="Contenido vinculado" :hint="hints[section]">
    <div v-for="{ module, rows, label } in groups" :key="module" class="text-[13px]">
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="$emit('navigate', module, module === 'siteSettings' ? rows[0]?.id ?? null : null)">
        {{ module === 'siteSettings' ? 'Editar en Ajustes' : `Gestionar ${label.toLowerCase()}` }}
      </button>
      <details v-if="module !== 'siteSettings'" class="mt-2 text-muted">
        <summary class="cursor-pointer py-1">{{ label }} en Inicio · {{ rows.length }}</summary>
        <ul>
          <li v-for="row in rows" :key="row.id">
            <button type="button" class="py-1 text-left text-soft underline underline-offset-4" @click="$emit('navigate',module,row.id)">
              {{ recordHeading(module,row.data) }}{{ row.data.featured ? ' · Destacado' : '' }}
            </button>
          </li>
        </ul>
      </details>
    </div>
  </AdminFormSection>
</template>
