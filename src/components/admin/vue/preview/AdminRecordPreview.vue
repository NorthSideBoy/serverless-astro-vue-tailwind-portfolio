<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import { useAdminStore } from '@/components/admin/lib/store'
import { asRecord, asString, asStringArray, localized } from '@/components/admin/lib/shared'
import { formatMonth, monthRangeLabel, mediaUrl, yearRangeLabel } from '@/components/admin/lib/format'
import TechIcon from '@/components/ui/vue/TechIcon.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  collection: 'experience' | 'education' | 'certifications' | 'technologies' | 'authors' | 'stackGroups'
  data: Record<string, any>
  locale: Locale
  id: string
}>()

const store = useAdminStore()
const techNames = computed(() => (Array.isArray(props.data.tech) ? props.data.tech : []).map((item: { id: string }) => store.technologyName(item.id)))
const bullets = computed(() => asStringArray(asRecord(props.data.bullets)[props.locale]).filter(Boolean))
const groupName = computed(() => props.data.stackGroupId ? store.stackGroupName(String(props.data.stackGroupId)) : '')
const relatedTechCount = computed(() => store.records.technologies.filter((row) => asString(asRecord(row.data).stackGroupId) === props.id).length)
</script>

<template>
  <div class="bg-page">
    <div class="border-b border-line px-5 py-4">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Vista pública · {{ locale.toUpperCase() }}</p>
      <p class="mt-1 text-[11.5px] leading-relaxed text-muted">Así aparece este registro en el sitio.</p>
    </div>
    <div class="p-4 md:p-5">
      <article v-if="collection === 'experience'" class="border border-line bg-panel/15 p-4">
        <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ monthRangeLabel(data.startMonth, data.endMonth) }}</p>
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
        <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ yearRangeLabel(data.startYear, data.endYear) }}</p>
        <h3 class="mt-3 font-display text-[19px] font-semibold leading-tight text-ink">{{ localized(data.title)[locale] || 'Formación' }}</h3>
        <p class="mt-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-soft">{{ data.institution }}</p>
        <p class="mt-2 text-[13px] leading-relaxed text-muted">{{ localized(data.description)[locale] }}</p>
      </article>

      <article v-else-if="collection === 'certifications'" class="border border-line bg-panel/15 p-4">
        <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ formatMonth(data.issuedMonth) }}</p>
        <h3 class="mt-3 font-display text-[18px] font-semibold leading-tight text-ink">{{ data.title || 'Certificación' }}</h3>
        <p class="mt-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted">{{ data.provider }}</p>
        <p class="mt-3 flex items-center gap-2 break-all text-[11.5px] text-soft"><UiIcon name="external-link" :size="12" /> {{ id }}</p>
      </article>

      <article v-else-if="collection === 'technologies'" class="border border-line bg-panel/15 p-4">
        <div class="flex items-center gap-3">
          <span class="grid h-11 w-11 place-items-center border border-line bg-sunken text-soft">
            <TechIcon :name="data.icon" :custom-icon="data.customIcon ? mediaUrl(String(data.customIcon)) : null" :size="26" />
          </span>
          <div class="min-w-0">
            <h3 class="font-display text-[18px] font-semibold text-ink">{{ data.name || 'Tecnología' }}</h3>
            <p class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ data.type === 'concept' ? 'Concepto' : 'Tecnología' }} · {{ localized(data.tag)[locale] }}</p>
          </div>
        </div>
        <div class="mt-3 space-y-1 border-t border-line pt-3 text-[11.5px] text-muted">
          <p v-if="data.href"><span class="text-ink">Enlace:</span> {{ data.href }}</p>
          <p v-if="groupName"><span class="text-ink">Grupo:</span> {{ groupName }}</p>
          <p v-if="data.icon"><span class="text-ink">Icono:</span> {{ data.icon }}</p>
          <p v-if="data.hoverColor" class="flex items-center gap-2"><span class="text-ink">Al pasar el cursor:</span> <span class="inline-block h-3 w-3 border border-line" :style="{ background: data.hoverColor.dark }" /> <span class="inline-block h-3 w-3 border border-line" :style="{ background: data.hoverColor.light }" /> {{ data.hoverColor.dark }} / {{ data.hoverColor.light }}</p>
        </div>
      </article>

      <article v-else-if="collection === 'authors'" class="border border-line bg-panel/15 p-4">
        <div class="flex items-center gap-3">
          <span class="grid h-12 w-12 place-items-center border border-line font-display text-[14px] font-bold text-soft">{{ data.initials || '··' }}</span>
          <div>
            <h3 class="font-display text-[18px] font-semibold text-ink">{{ data.name || 'Autor' }}</h3>
            <p class="font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ id }}</p>
          </div>
        </div>
        <p class="mt-3 text-[13px] leading-relaxed text-muted">{{ localized(data.note)[locale] }}</p>
        <p v-if="data.cta" class="mt-3 flex items-center gap-2 text-[11.5px] text-soft"><UiIcon name="arrow-right" :size="12" /> {{ localized(data.cta.label)[locale] }} · {{ data.cta.href }}</p>
      </article>

      <article v-else-if="collection === 'stackGroups'" class="border border-line bg-panel/15 p-4">
        <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">Grupo del stack · {{ relatedTechCount }} tecnologías</p>
        <h3 class="mt-3 font-display text-[19px] font-semibold text-ink">{{ localized(data.name)[locale] || 'Grupo' }}</h3>
        <p class="mt-2 text-[13px] leading-relaxed text-muted">{{ localized(data.description)[locale] }}</p>
      </article>
    </div>
  </div>
</template>
