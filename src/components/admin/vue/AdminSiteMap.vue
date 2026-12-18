<script setup lang="ts">
import { computed } from 'vue'
import type { SiteMapRow } from '@/components/admin/lib/siteMap'
import type { ModuleKey } from '@/components/admin/lib/collections'
import type { HealthSnapshot } from '@/components/admin/lib/health'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  chapters: SiteMapRow[]
  global: SiteMapRow
  checks: HealthSnapshot['checks']
}>()

const emit = defineEmits<{
  navigate: [module: ModuleKey, id?: string | null]
}>()

const warningCount = computed(() => props.checks.filter((check) => check.state !== 'ok').length)
const okCount = computed(() => props.checks.length - warningCount.value)

function isCompound(seal: string): boolean {
  return Array.from(seal).length > 1
}

function openRow(row: SiteMapRow) {
  const action = row.actions[0]
  if (action) emit('navigate', action.module, action.id)
}
</script>

<template>
  <PlateFrame tone="section" class="min-w-0 overflow-hidden">
    <header class="flex flex-wrap items-center justify-between gap-2.5 border-b border-line bg-panel/10 px-4 py-3 md:gap-3 md:py-3.5">
      <div class="min-w-0">
        <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-soft">Mapa de la página</p>
        <h2 class="mt-1 font-display text-[18px] font-semibold tracking-[-0.015em] text-ink">Inicio, capítulo por capítulo</h2>
      </div>
      <span class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">{{ chapters.length }} capítulos</span>
    </header>

    <div class="divide-y divide-line">
      <div
        v-for="row in chapters"
        :key="row.id"
        class="grid gap-2 px-4 py-3 transition-colors hover:bg-panel/25 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.85fr)_auto] md:items-center md:gap-4 md:py-4"
      >
        <button type="button" class="admin-sitemap-primary flex min-w-0 items-start gap-3 text-left disabled:cursor-default" :disabled="!row.actions.length" @click="openRow(row)">
          <span class="seal-stamp" :class="{ 'seal-stamp--stacked': isCompound(row.seal) }" aria-hidden="true">{{ row.seal }}</span>
          <span class="min-w-0">
            <span class="block font-display text-[14px] font-semibold leading-tight text-ink">{{ row.label }}</span>
            <span class="mt-1 block text-[12px] leading-relaxed text-muted">{{ row.hint }}</span>
          </span>
        </button>

        <div class="min-w-0 pl-10 md:pl-0">
          <p class="text-[12px] leading-relaxed text-ink">{{ row.detail }}</p>
          <div class="mt-1.5">
            <AdminStatusBadge :label="row.status.label" :tone="row.status.tone" />
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 pl-10 md:justify-end md:pl-0">
          <a
            v-if="row.publicPath"
            :href="row.publicPath"
            target="_blank"
            rel="noopener noreferrer"
            class="admin-icon-btn"
            :aria-label="`Ver ${row.label} en el sitio público`"
            title="Ver en el sitio"
          ><UiIcon name="external-link" :size="14" /></a>
          <button
            v-for="(action, index) in row.actions"
            :key="`${action.module}:${action.id ?? action.label}`"
            type="button"
            class="admin-btn admin-btn--sm"
            :class="index === 0 ? 'admin-btn--ghost' : 'admin-btn--quiet'"
            @click="emit('navigate', action.module, action.id)"
          >{{ action.label }}</button>
        </div>
      </div>
    </div>

    <div class="border-t border-line bg-panel/10">
      <p class="border-b border-line px-4 py-2.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Ajustes globales</p>
      <div class="grid gap-2 px-4 py-3 transition-colors hover:bg-panel/25 md:grid-cols-[minmax(0,1.05fr)_minmax(0,0.85fr)_auto] md:items-center md:gap-4 md:py-4">
        <div class="flex min-w-0 items-start gap-3">
          <span class="grid h-7 w-7 shrink-0 place-items-center border border-line-strong/70 text-muted" aria-hidden="true"><UiIcon name="user" :size="13" /></span>
          <span class="min-w-0">
            <span class="block font-display text-[14px] font-semibold leading-tight text-ink">{{ global.label }}</span>
            <span class="mt-1 block text-[12px] leading-relaxed text-muted">{{ global.hint }}</span>
          </span>
        </div>
        <div class="min-w-0 pl-10 md:pl-0">
          <p class="text-[12px] leading-relaxed text-ink">{{ global.detail }}</p>
          <div class="mt-1.5"><AdminStatusBadge :label="global.status.label" :tone="global.status.tone" /></div>
        </div>
        <div class="flex flex-wrap items-center gap-1.5 pl-10 md:justify-end md:pl-0">
          <button
            v-for="action in global.actions"
            :key="action.module"
            type="button"
            class="admin-btn admin-btn--ghost admin-btn--sm"
            @click="emit('navigate', action.module, action.id)"
          >{{ action.label }}</button>
        </div>
      </div>
    </div>

    <details class="group border-t border-line">
      <summary class="flex cursor-pointer list-none flex-wrap items-center gap-x-2 gap-y-1 px-4 py-3 text-[12px] text-muted transition hover:text-ink [&::-webkit-details-marker]:hidden">
        <UiIcon name="circle-check" :size="14" :class="warningCount ? 'text-soft' : 'text-status'" />
        <span class="font-semibold text-ink">Comprobaciones del contenido</span>
        <span>{{ okCount }} correctas<span v-if="warningCount"> · {{ warningCount }} {{ warningCount === 1 ? 'aviso' : 'avisos' }}</span></span>
        <UiIcon name="chevron-down" :size="14" class="ml-auto transition group-open:rotate-180" />
      </summary>
      <ul class="grid gap-x-6 gap-y-3 border-t border-line bg-page/35 px-4 py-4 sm:grid-cols-2">
        <li v-for="check in checks" :key="check.id" class="flex items-start gap-2.5">
          <UiIcon :name="check.state === 'ok' ? 'circle-check' : 'circle-exclamation-point'" :size="14" class="mt-0.5 shrink-0" :class="check.state === 'ok' ? 'text-status' : 'text-soft'" />
          <span class="min-w-0">
            <span class="block text-[12px] font-semibold text-ink">{{ check.label }}</span>
            <span class="mt-0.5 block text-[12px] leading-relaxed text-muted">{{ check.detail }}</span>
          </span>
        </li>
      </ul>
    </details>
  </PlateFrame>
</template>

<style scoped>
.seal-stamp {
  display: inline-flex;
  width: 1.9rem;
  height: 1.9rem;
  flex: none;
  align-items: center;
  justify-content: center;
  border: 1px solid color-mix(in srgb, var(--c-soft) 42%, var(--c-line));
  color: var(--c-soft);
  font-family: var(--font-seal);
  font-size: 0.95rem;
  font-weight: 500;
  line-height: 1;
}

.seal-stamp--stacked {
  font-size: 0.66rem;
  line-height: 0.88;
  letter-spacing: 0;
  text-orientation: upright;
  writing-mode: vertical-rl;
}
</style>
