<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import { useAdminStore } from '@/components/admin/lib/store'
import { asRecord, asString, asStringArray, localized } from '@/components/admin/lib/shared'
import { formatMonth, monthRangeLabel, yearRangeLabel } from '@/components/admin/lib/format'
import TechnologyPortrait from '../TechnologyPortrait.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  collection: 'experience' | 'education' | 'certifications' | 'technologies' | 'stackGroups'
  data: Record<string, any>
  locale: Locale
  id: string
}>()

const store = useAdminStore()
const techNames = computed(() => (Array.isArray(props.data.tech) ? props.data.tech : []).map((item: { id: string }) => store.technologyName(item.id)))
const bullets = computed(() => asStringArray(asRecord(props.data.bullets)[props.locale]).filter(Boolean))
const groupName = computed(() => {
  const id = String(props.data.stackGroupId ?? '')
  return id && store.stackGroupsById.value.has(id) ? store.stackGroupName(id) : ''
})
const relatedTechCount = computed(() => store.records.technologies.filter((row) => asString(asRecord(row.data).stackGroupId) === props.id).length)
</script>

<template>
  <div class="bg-page">
    <div class="border-b border-line px-5 py-4">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{{ collection === 'technologies' ? 'Ficha del registro' : 'Vista pública' }} · {{ locale.toUpperCase() }}</p>
      <p class="mt-1 text-[12px] leading-relaxed text-muted">{{ collection === 'technologies' ? 'Resumen del borrador; las marcas de biblioteca se resuelven al compilar.' : 'Así aparece este registro en el sitio.' }}</p>
    </div>
    <div class="p-4 md:p-5">
      <article v-if="collection === 'experience'" class="border border-line bg-panel/15 p-4">
        <p class="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
          <UiIcon name="calendar-days" :size="12" class="shrink-0 text-soft" />
          <span>{{ monthRangeLabel(data.startMonth, data.endMonth) }}</span>
        </p>
        <p class="mt-1 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ localized(data.location)[locale] }}</p>
        <h3 class="mt-3 font-display text-[19px] font-semibold leading-tight text-ink">{{ data.org || 'Organización' }}</h3>
        <p class="mt-1 font-mono text-[10.5px] uppercase tracking-[0.1em] text-soft">{{ data.role }}</p>
        <p class="mt-3 text-[13px] leading-relaxed text-muted">{{ localized(data.summary)[locale] }}</p>
        <ul v-if="bullets.length" class="mt-3 space-y-1.5">
          <li v-for="bullet in bullets" :key="bullet" class="flex gap-2 text-[12px] leading-relaxed text-muted"><span class="mt-[0.6em] h-1 w-1 shrink-0 bg-muted" />{{ bullet }}</li>
        </ul>
        <div class="mt-3 flex flex-wrap gap-2">
          <span v-for="tech in techNames" :key="tech" class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ tech }}</span>
        </div>
      </article>

      <article v-else-if="collection === 'education'" class="border border-line bg-panel/15 p-4">
        <p class="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
          <UiIcon name="calendar-days" :size="12" class="shrink-0 text-soft" />
          <span>{{ yearRangeLabel(data.startYear, data.endYear) }}</span>
        </p>
        <h3 class="mt-3 font-display text-[19px] font-semibold leading-tight text-ink">{{ localized(data.title)[locale] || 'Formación' }}</h3>
        <p class="mt-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-soft">{{ data.institution }}</p>
        <p class="mt-2 text-[13px] leading-relaxed text-muted">{{ localized(data.description)[locale] }}</p>
      </article>

      <article v-else-if="collection === 'certifications'" class="border border-line bg-panel/15 p-4">
        <p class="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-muted">
          <UiIcon name="calendar-days" :size="12" class="shrink-0 text-soft" />
          <time :datetime="String(data.issuedMonth ?? '')">{{ formatMonth(data.issuedMonth) }}</time>
        </p>
        <h3 class="mt-3 font-display text-[18px] font-semibold leading-tight text-ink">{{ data.title || 'Certificación' }}</h3>
        <p class="mt-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted">{{ data.provider }}</p>
        <p class="mt-3 flex items-center gap-2 break-all text-[12px] text-soft"><UiIcon name="external-link" :size="12" /> {{ id }}</p>
      </article>

      <article v-else-if="collection === 'technologies'" class="border border-line bg-panel/15">
        <div class="p-4">
          <TechnologyPortrait :data="data" :group-name="groupName" :locale="locale" />
        </div>
        <dl class="grid gap-3 border-t border-line p-4 text-[12px] sm:grid-cols-2">
          <div>
            <dt class="text-muted">Enlace</dt>
            <dd class="mt-1 break-all text-ink">{{ data.href || 'Sin enlace' }}</dd>
          </div>
          <div v-if="data.type === 'technology' && data.stackGroupId && data.hoverColor">
            <dt class="text-muted">Colores de interacción</dt>
            <dd class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-ink">
              <span class="inline-flex items-center gap-1"><span class="h-3 w-3 border border-line" :style="{ backgroundColor: data.hoverColor.dark }" /> Oscuro</span>
              <span class="inline-flex items-center gap-1"><span class="h-3 w-3 border border-line" :style="{ backgroundColor: data.hoverColor.light }" /> Claro</span>
            </dd>
          </div>
        </dl>
      </article>

      <article v-else-if="collection === 'stackGroups'" class="border border-line bg-panel/15 p-4">
        <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Grupo del stack · {{ relatedTechCount }} tecnologías</p>
        <h3 class="mt-3 font-display text-[19px] font-semibold text-ink">{{ localized(data.name)[locale] || 'Grupo' }}</h3>
        <p class="mt-2 text-[13px] leading-relaxed text-muted">{{ localized(data.description)[locale] }}</p>
      </article>
    </div>
  </div>
</template>
