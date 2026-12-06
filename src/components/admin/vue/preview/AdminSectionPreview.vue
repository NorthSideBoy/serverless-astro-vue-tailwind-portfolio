<script setup lang="ts">
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import { useAdminStore } from '@/components/admin/lib/store'
import { sectionDefinition, sectionSurfaceLabel } from '@/data/sections/definitions'
import SealEyebrow from '@/components/ui/vue/SealEyebrow.vue'
import RichInline from '@/components/ui/vue/RichInline.vue'
import RichBlocks from '@/components/ui/vue/RichBlocks.vue'

const props = defineProps<{ data: Record<string, any>; locale: Locale }>()
const store = useAdminStore()
const definition = computed(() => sectionDefinition(props.data.id))
const copy = computed(() => props.data.copy?.[props.locale] ?? props.data.copy?.es ?? {})
const staticCopy = computed(() => content[props.locale])
const settings = computed(() => store.records.siteSettings[0]?.data ?? {})
const identity = computed(() => settings.value.identity ?? {})
const contact = computed(() => settings.value.contact ?? {})
const surfaces = computed(() => definition.value
  ? definition.value.surfaces.map((surface) => sectionSurfaceLabel(surface, definition.value!))
  : [])
const isHero = computed(() => props.data.id === 'hero')
const isAbout = computed(() => props.data.id === 'about')
const isContact = computed(() => props.data.id === 'contact')
const hasIndex = computed(() => Boolean(copy.value.index))
const hasMore = computed(() => Boolean(copy.value.more))
const socials = computed(() => Array.isArray(contact.value.socials) ? contact.value.socials : [])
const stats = computed(() => Array.isArray(copy.value.stats) ? copy.value.stats : [])
const body = computed(() => Array.isArray(copy.value.body) ? copy.value.body : [])
const facts = computed(() => Array.isArray(copy.value.facts) ? copy.value.facts : [])
const roles = computed(() => Array.isArray(copy.value.roles) ? copy.value.roles : [])
const servicesPrimary = computed(() => Array.isArray(copy.value.primary) ? copy.value.primary : [])
const servicesComplementary = computed(() => Array.isArray(copy.value.complementary) ? copy.value.complementary : [])
const skillAreas = computed(() => Array.isArray(copy.value.areas) ? copy.value.areas : [])
const skillPractices = computed(() => Array.isArray(copy.value.practices) ? copy.value.practices : [])

const title = computed(() => {
  if (isHero.value) return ''
  if (isAbout.value) return [copy.value.title ? `${copy.value.title},` : '', copy.value.titleAccent].filter(Boolean).join(' ')
  return copy.value.title || ''
})
const statementNodes = computed(() => Array.isArray(copy.value.statement) ? copy.value.statement : [])
const leadNodes = computed(() => Array.isArray(copy.value.lead) ? copy.value.lead : [])
const contactParagraphNodes = computed(() => Array.isArray(copy.value.paragraph) ? copy.value.paragraph : [])
const eyebrow = computed(() => copy.value.eyebrow || '')
const name = computed(() => identity.value.alternateName || 'Alias')
const person = computed(() => identity.value.personName || 'Nombre')
const role = computed(() => identity.value.role || 'Rol')
const availability = computed(() => {
  const value = identity.value.availability?.[props.locale] || identity.value.availability?.es || ''
  const location = settings.value.location?.short || ''
  const timezone = settings.value.location?.timezone || ''
  return [value, location, timezone ? `(${timezone})` : ''].filter(Boolean).join(' · ')
})
</script>

<template>
  <div v-if="!definition" class="border border-line bg-page p-6">
    <p class="text-[13px] text-muted">Sección desconocida: {{ data.id }}</p>
  </div>

  <div v-else class="space-y-4 p-4">
    <div class="border border-line bg-page p-6 md:p-8">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{{ definition.label }} · Inicio</p>
        <p class="font-mono text-[10px] text-muted">#{{ definition.anchor }}</p>
      </div>

      <template v-if="isHero">
        <p class="mt-6 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-soft">
          <SealEyebrow :seal="definition.seal" :label="eyebrow || 'Antetítulo'" />
        </p>
        <h2 class="mt-4 font-serif text-[36px] font-black leading-[1.02] tracking-[-0.035em] text-ink">{{ name }}</h2>
        <p class="mt-2 font-display text-[18px] text-ink/80">{{ person }}</p>
        <p class="mt-3 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">{{ role }}</p>
        <p class="mt-5 max-w-[54ch] text-[15px] leading-relaxed text-muted"><RichInline :nodes="statementNodes" :locale="locale" /></p>
        <div class="mt-6 flex flex-wrap gap-2">
          <span class="rounded-full bg-action px-4 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-on-action">{{ copy.primary }}</span>
          <span class="rounded-full border border-line px-4 py-2 font-mono text-[10px] uppercase tracking-[0.08em] text-soft">{{ copy.secondary }}</span>
        </div>
        <p class="mt-5 font-mono text-[10px] leading-relaxed text-muted">{{ availability }}</p>
        <div v-if="stats.length" class="mt-6 grid grid-cols-2 gap-px border-y border-line bg-line">
          <div v-for="(stat, index) in stats" :key="index" class="bg-page px-4 py-3">
            <p class="font-display text-[26px] font-bold leading-none tracking-[-0.04em]" :class="index === 1 ? 'text-soft' : 'text-ink'">{{ stat.value }}</p>
            <p class="mt-1.5 font-mono text-[10px] leading-relaxed text-muted">{{ stat.label }}</p>
          </div>
        </div>
      </template>

      <template v-else>
        <p class="mt-6 font-mono text-[10.5px] font-medium uppercase tracking-[0.12em] text-soft">
          <SealEyebrow :seal="definition.seal" :label="eyebrow || 'Antetítulo'" />
        </p>
        <h2 class="type-chapter mt-4 max-w-[22ch] font-display font-bold leading-[1.05] tracking-[-0.025em] text-ink">
          {{ title || 'Título de la sección' }}
        </h2>
        <p v-if="leadNodes.length" class="mt-4 max-w-[60ch] text-[13px] leading-relaxed text-muted"><RichInline :nodes="leadNodes" :locale="locale" /></p>

        <template v-if="isAbout">
          <p class="mt-4 text-[13px] text-ink/80">{{ person }}</p>
          <p class="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ role }}</p>
          <div class="mt-4 border-t border-line pt-4 text-[13px] leading-relaxed text-muted">
            <RichBlocks :blocks="body" :locale="locale" />
          </div>
          <div v-if="facts.length" class="mt-4 border-t border-line pt-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-soft">{{ staticCopy.about.recordLabel }}</p>
            <dl class="mt-3 grid gap-px border border-line bg-line sm:grid-cols-2">
              <div v-for="(fact, index) in facts" :key="index" class="bg-page p-3">
                <dt class="font-mono text-[9.5px] uppercase tracking-[0.06em] text-muted">{{ fact.label }}</dt>
                <dd class="mt-1 text-[12px] text-ink">{{ fact.value }}</dd>
              </div>
            </dl>
          </div>
          <div v-if="roles.length" class="mt-4 border-t border-line pt-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-soft">{{ staticCopy.about.rolesLabel }}</p>
            <div class="mt-3 grid gap-px border border-line bg-line sm:grid-cols-2">
              <div v-for="(item, index) in roles" :key="index" class="bg-page p-3">
                <p class="font-display text-[13px] font-semibold text-ink">{{ item.title }}</p>
                <p class="mt-1 text-[11px] leading-relaxed text-muted"><RichInline :nodes="item.description" :locale="locale" /></p>
              </div>
            </div>
          </div>
        </template>

        <template v-if="data.id === 'stack'">
          <div class="mt-4 border-t border-line pt-3">
            <p class="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">Rótulos fijos en código</p>
            <p class="mt-2 font-mono text-[10.5px] uppercase tracking-[0.06em] text-ink">{{ staticCopy.stack.technologiesLabel }} · {{ staticCopy.stack.areasLabel }} · {{ staticCopy.stack.coreLabel }}</p>
          </div>
        </template>

        <template v-if="data.id === 'experience'">
          <div class="mt-4 border-t border-line pt-3">
            <p class="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">Acción y vínculos fijos en código</p>
            <p class="mt-2 text-[12px] text-ink">{{ staticCopy.experience.downloadCv }}</p>
            <p class="mt-1 font-mono text-[10px] text-muted">{{ staticCopy.projects.projectLabel }} · {{ staticCopy.projects.projectsLabel }} · {{ staticCopy.projects.reviewLabel }} · {{ staticCopy.projects.reviewsLabel }}</p>
          </div>
        </template>

        <template v-if="isContact">
          <p class="mt-4 max-w-[52ch] font-display text-[20px] font-semibold leading-snug text-ink">{{ copy.question }}</p>
          <p class="mt-2 max-w-[60ch] text-[13px] leading-relaxed text-muted"><RichInline :nodes="contactParagraphNodes" :locale="locale" /></p>
          <div class="mt-4 flex flex-wrap gap-2">
            <span v-for="badge in copy.badges ?? []" :key="badge" class="rounded-full border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.05em] text-muted">{{ badge }}</span>
          </div>
          <div class="mt-4 grid gap-2 border-t border-line pt-4 text-[12px] text-muted">
            <p class="break-all text-ink">{{ contact.email }}</p>
            <p>{{ contact.phone }}</p>
            <p class="flex flex-wrap gap-2">
              <span v-for="social in socials" :key="social.href" class="border border-line px-2 py-1 font-mono text-[10px]">{{ social.label }}</span>
            </p>
          </div>
        </template>

        <template v-if="data.id === 'services'">
          <div class="mt-4 border-t border-line pt-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-soft">{{ copy.primaryLabel }}</p>
            <div class="mt-3 space-y-2">
              <div v-for="(service, index) in servicesPrimary" :key="index" class="border border-line bg-panel/10 p-3">
                <p class="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">SRV {{ String(index + 1).padStart(2, '0') }}</p>
                <p class="mt-1 font-display text-[15px] font-semibold text-ink">{{ service.title }}</p>
                <p class="mt-1 text-[11.5px] leading-relaxed text-muted"><RichInline :nodes="service.description" :locale="locale" /></p>
                <p v-if="service.scope?.length" class="mt-2 flex flex-wrap gap-1.5">
                  <span v-for="tag in service.scope" :key="tag" class="border border-line px-1.5 py-0.5 font-mono text-[9px] uppercase tracking-[0.05em] text-muted">{{ tag }}</span>
                </p>
              </div>
            </div>
          </div>
          <div class="mt-4 border-t border-line pt-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-soft">{{ copy.complementaryLabel }}</p>
            <div class="mt-3 space-y-2">
              <div v-for="(service, index) in servicesComplementary" :key="index" class="border border-line bg-panel/10 p-3">
                <p class="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">SRV {{ String(index + 1 + servicesPrimary.length).padStart(2, '0') }}</p>
                <p class="mt-1 font-display text-[14px] font-semibold text-ink">{{ service.title }}</p>
                <p class="mt-1 text-[11.5px] leading-relaxed text-muted"><RichInline :nodes="service.description" :locale="locale" /></p>
              </div>
            </div>
          </div>
        </template>

        <template v-if="data.id === 'skills'">
          <div class="mt-4 border-t border-line pt-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-soft">{{ staticCopy.skills.areasLabel }}</p>
            <div class="mt-3 space-y-2">
              <div v-for="(area, index) in skillAreas" :key="index" class="border border-line bg-panel/10 p-3">
                <p class="font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">{{ String(index + 1).padStart(2, '0') }} · {{ area.detail }}</p>
                <p class="mt-1 font-display text-[15px] font-semibold text-ink">{{ area.label }}</p>
                <p class="mt-1 text-[11.5px] font-medium text-ink/80">{{ area.decision }}</p>
                <p class="mt-1 text-[11.5px] leading-relaxed text-muted"><RichInline :nodes="area.what" :locale="locale" /></p>
              </div>
            </div>
          </div>
          <div class="mt-4 border-t border-line pt-4">
            <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-soft">{{ staticCopy.skills.practicesLabel }}</p>
            <div class="mt-3 grid gap-2 sm:grid-cols-3">
              <div v-for="(practice, index) in skillPractices" :key="index" class="border border-line bg-panel/10 p-3">
                <p class="font-mono text-[9.5px] uppercase tracking-[0.06em] text-soft">{{ practice.label }}</p>
                <p class="mt-1 text-[11.5px] leading-relaxed text-muted"><RichInline :nodes="practice.what" :locale="locale" /></p>
              </div>
            </div>
          </div>
        </template>

        <div v-if="hasMore" class="mt-8 border border-line bg-panel/15 p-4">
          <p class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ copy.more?.eyebrow }}</p>
          <p class="mt-2 font-display text-[18px] font-semibold text-ink">{{ copy.more?.title }}</p>
          <p class="mt-1 text-[13px] leading-relaxed text-muted"><RichInline v-if="copy.more?.lead" :nodes="copy.more.lead" :locale="locale" /></p>
        </div>
      </template>

      <p class="mt-6 border-t border-line pt-3 font-mono text-[9.5px] uppercase tracking-[0.08em] text-muted">
        Sección fija · {{ surfaces.join(' · ') }}
      </p>
    </div>

    <div v-if="hasIndex" class="border border-line bg-page p-6">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-soft">Página de índice</p>
      <p class="mt-2 font-mono text-[10px] text-muted">{{ surfaces.find((surface) => surface.startsWith('/')) }}</p>
      <p class="mt-4 font-mono text-[10.5px] uppercase tracking-[0.12em] text-muted">{{ copy.index?.eyebrow }}</p>
      <h2 class="mt-3 font-display text-[26px] font-bold leading-tight tracking-[-0.025em] text-ink">{{ copy.index?.title }}</h2>
      <p class="mt-2 text-[13px] leading-relaxed text-muted"><RichInline v-if="copy.index?.lead" :nodes="copy.index.lead" :locale="locale" /></p>
      <div class="mt-4 border-t border-line pt-3 text-[11px] text-muted">
        <p class="font-mono uppercase tracking-[0.08em]">Metadatos</p>
        <p class="mt-1">{{ copy.index?.meta?.title }}</p>
        <p class="mt-1">{{ copy.index?.meta?.description }}</p>
      </div>
    </div>
  </div>
</template>
