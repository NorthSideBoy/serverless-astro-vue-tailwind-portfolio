<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import {
  AnalyticsApiError,
  fetchTraffic,
  type TrafficRange,
  type TrafficOverview,
} from '@/lib/admin/analyticsApi'
import { formatRelative } from '@/components/admin/lib/format'
import {
  browserLabel,
  countryLabel,
  deviceLabel,
  formatTrafficBytes,
  formatTrafficNumber,
  formatTrafficShare,
  pageTitle,
  referrerLabel,
  safePublicPath,
  statusTone,
  trafficRangeLabel,
  trafficRangeOptions,
} from '@/components/admin/lib/traffic'
import AdminEmptyState from '../ui/AdminEmptyState.vue'
import AdminPanel from '../ui/AdminPanel.vue'
import AdminSkeleton from '../ui/AdminSkeleton.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import TrafficChart from './TrafficChart.vue'

const range = ref<TrafficRange>('30d')
const data = ref<TrafficOverview | null>(null)
const loading = ref(false)
const error = ref('')
const errorCode = ref('')
let activeRequest: AbortController | null = null
let requestId = 0

const initialLoading = computed(() => loading.value && !data.value)
const configMissing = computed(() => errorCode.value === 'CONFIG_MISSING' || errorCode.value === 'CONFIG_INVALID')
const rangeDescription = computed(() => trafficRangeLabel(range.value))
const updatedLabel = computed(() => (data.value?.generatedAt ? formatRelative(data.value.generatedAt) : ''))

const isEmpty = computed(() => {
  const overview = data.value
  return Boolean(overview && overview.totals.pageViews === 0 && overview.edge.requests === 0)
})

const kpis = computed(() => {
  const overview = data.value
  if (!overview) return []
  return [
    {
      label: 'Visitas',
      value: formatTrafficNumber(overview.totals.visits),
      detail: 'Páginas vistas directas o llegadas desde otro sitio.',
    },
    {
      label: 'Páginas vistas',
      value: formatTrafficNumber(overview.totals.pageViews),
      detail: 'Páginas del sitio vistas por los visitantes.',
    },
    {
      label: 'Solicitudes',
      value: formatTrafficNumber(overview.edge.requests),
      detail: 'Solicitudes recibidas por el sitio público, sin contar el panel.',
    },
    {
      label: 'Ancho de banda',
      value: formatTrafficBytes(overview.edge.bytes),
      detail: 'Datos enviados al responder las solicitudes.',
    },
  ]
})

const topPages = computed(() => (data.value?.topPages ?? []).map((row) => ({
  ...row,
  title: pageTitle(row.path),
  href: safePublicPath(row.path),
})))

const referrers = computed(() => (data.value?.referrers ?? []).map((row) => ({
  ...row,
  label: referrerLabel(row.host),
})))

const audienceSections = computed(() => [
  {
    id: 'countries',
    title: 'Países',
    rows: (data.value?.countries ?? []).map((row) => ({ ...row, label: countryLabel(row.key) })),
  },
  {
    id: 'devices',
    title: 'Dispositivos',
    rows: (data.value?.devices ?? []).map((row) => ({ ...row, label: deviceLabel(row.key) })),
  },
  {
    id: 'browsers',
    title: 'Navegadores',
    rows: (data.value?.browsers ?? []).map((row) => ({ ...row, label: browserLabel(row.key) })),
  },
])

const statuses = computed(() => (data.value?.edge.statuses ?? []).map((row) => ({
  ...row,
  tone: statusTone(row.status),
})))

function barWidth(share: number): string {
  const percent = Math.min(100, Math.max(0, Number.isFinite(share) ? share * 100 : 0))
  return `${Math.max(percent > 0 ? 2 : 0, percent).toFixed(2)}%`
}

function statusBarClass(status: number): string {
  const tone = statusTone(status)
  if (tone === 'server') return 'bg-danger/80'
  if (tone === 'client') return 'bg-line-strong'
  if (tone === 'redirect') return 'bg-muted/60'
  return 'bg-soft/75'
}

async function load(): Promise<void> {
  activeRequest?.abort()
  const controller = new AbortController()
  activeRequest = controller
  const id = ++requestId
  loading.value = true
  error.value = ''
  errorCode.value = ''
  try {
    const result = await fetchTraffic(range.value, controller.signal)
    if (id !== requestId) return
    data.value = result
  } catch (cause) {
    if (controller.signal.aborted || id !== requestId) return
    const apiError = cause instanceof AnalyticsApiError ? cause : null
    error.value = apiError?.message
      ?? (cause instanceof Error ? cause.message : 'No se pudo consultar el tráfico del sitio.')
    errorCode.value = apiError?.code ?? ''
  } finally {
    if (id === requestId) loading.value = false
  }
}

function selectRange(next: TrafficRange) {
  if (next === range.value || loading.value) return
  range.value = next
  data.value = null
  void load()
}

onMounted(() => {
  void load()
})

onBeforeUnmount(() => {
  activeRequest?.abort()
  activeRequest = null
})

defineExpose({ reload: load })
</script>

<template>
  <section aria-labelledby="metrics-traffic-heading">
    <div class="flex flex-wrap items-end justify-between gap-3 border-b border-line pb-3">
      <div class="min-w-0">
        <h2 id="metrics-traffic-heading" class="font-display text-[20px] font-bold tracking-[-0.02em] text-ink md:text-[24px]">Tráfico del sitio</h2>
        <p class="mt-1 max-w-[68ch] text-[12.5px] leading-relaxed text-muted">
          Visitas, páginas vistas y solicitudes del sitio público.
        </p>
      </div>
      <div class="inline-flex items-center gap-1 border border-line bg-panel/10 p-1" role="group" aria-label="Periodo de medición">
        <button
          v-for="option in trafficRangeOptions"
          :key="option.value"
          type="button"
          class="admin-btn admin-btn--sm"
          :class="range === option.value ? 'admin-btn--primary' : 'admin-btn--quiet'"
          :aria-pressed="range === option.value"
          :disabled="loading"
          @click="selectRange(option.value)"
        >{{ option.label }}</button>
      </div>
    </div>
    <p class="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted" aria-live="polite">
      <span>{{ rangeDescription }}</span>
      <template v-if="updatedLabel">
        <span aria-hidden="true">·</span>
        <span>Actualizado {{ updatedLabel }}</span>
      </template>
    </p>

      <div v-if="initialLoading" class="mt-4 md:mt-5">
        <p class="mb-3 flex items-center justify-center gap-2 text-[13px] text-muted" role="status">
          <Spinner size="sm" /> Cargando el tráfico del sitio…
        </p>
        <AdminSkeleton :rows="5" />
      </div>

      <div v-else-if="error && !data" class="mt-4 md:mt-5">
        <AdminPanel>
          <AdminEmptyState
            :icon="configMissing ? 'chart-column' : 'triangle-exclamation-point'"
            :title="configMissing ? 'Tráfico sin configurar' : 'No se pudo cargar el tráfico'"
            :description="error"
          >
            <button v-if="!configMissing" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="load">
              <UiIcon name="refresh-cw" :size="12" /> Reintentar
            </button>
          </AdminEmptyState>
        </AdminPanel>
      </div>

      <div v-else-if="data && isEmpty" class="mt-4 md:mt-5">
        <AdminPanel>
          <AdminEmptyState
            icon="chart-column"
            title="Sin tráfico en este periodo"
            description="No hay páginas vistas ni solicitudes registradas en este periodo."
          >
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="loading" @click="load">
              <UiIcon name="refresh-cw" :size="12" /> Actualizar
            </button>
          </AdminEmptyState>
        </AdminPanel>
      </div>

      <template v-else-if="data">
        <p v-if="error" class="mt-4 flex flex-wrap items-center gap-2 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger" role="alert">
          {{ error }}
          <button type="button" class="underline" @click="load">Reintentar</button>
        </p>

        <section class="mt-4 grid gap-px border border-line bg-line sm:grid-cols-2 lg:grid-cols-4 md:mt-5" aria-label="Resumen de tráfico" :aria-busy="loading">
          <div v-for="item in kpis" :key="item.label" class="min-w-0 bg-page px-4 py-3.5 md:px-5 md:py-4">
            <p class="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted">{{ item.label }}</p>
            <p class="mt-2 font-display text-[28px] font-bold leading-none tracking-[-0.03em] text-ink tabular-nums md:text-[34px]">{{ item.value }}</p>
            <p class="mt-2 text-[11.5px] leading-relaxed text-muted">{{ item.detail }}</p>
          </div>
        </section>

        <div class="mt-3 grid items-start gap-3 md:mt-4 md:gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(20rem,0.85fr)]">
          <div class="min-w-0 space-y-3 md:space-y-4">
            <AdminPanel title="Evolución diaria" description="Páginas vistas y visitas por día (UTC).">
              <TrafficChart :series="data.series" :range="data.range" />
            </AdminPanel>

            <AdminPanel title="Páginas más vistas" description="Rutas públicas ordenadas por páginas vistas." flush>
              <ul v-if="topPages.length" class="divide-y divide-line">
                <li v-for="row in topPages" :key="row.path" class="px-4 py-2.5">
                  <div class="flex items-baseline justify-between gap-3">
                    <div class="flex min-w-0 items-baseline gap-2">
                      <component
                        :is="row.href ? 'a' : 'span'"
                        :href="row.href ?? undefined"
                        :target="row.href ? '_blank' : undefined"
                        :rel="row.href ? 'noopener noreferrer' : undefined"
                        class="truncate font-mono text-[12px] text-ink"
                        :class="row.href ? 'transition hover:text-soft hover:underline hover:decoration-soft/50 hover:underline-offset-4' : ''"
                      >{{ row.path }}</component>
                      <span v-if="row.title !== row.path" class="shrink-0 text-[11px] text-muted">{{ row.title }}</span>
                      <UiIcon v-if="row.href" name="external-link" :size="11" class="shrink-0 text-muted" aria-hidden="true" />
                    </div>
                    <div class="flex shrink-0 items-baseline gap-2.5 font-mono text-[11.5px] tabular-nums">
                      <span class="text-ink">{{ formatTrafficNumber(row.pageViews) }}</span>
                      <span class="w-11 text-right text-muted">{{ formatTrafficShare(row.share) }}</span>
                    </div>
                  </div>
                  <div class="mt-2 h-1 bg-line/60" aria-hidden="true">
                    <div class="h-full bg-soft/75" :style="{ width: barWidth(row.share) }" />
                  </div>
                </li>
              </ul>
              <p v-else class="px-4 py-5 text-[12px] text-muted">Sin páginas vistas en este periodo.</p>
            </AdminPanel>
          </div>

          <div class="min-w-0 space-y-3 md:space-y-4">
            <AdminPanel title="Origen del tráfico" description="Visitas directas y sitios externos." flush>
              <ul v-if="referrers.length" class="divide-y divide-line">
                <li v-for="row in referrers" :key="row.host || 'direct'" class="px-4 py-2.5">
                  <div class="flex items-baseline justify-between gap-3">
                    <span class="min-w-0 truncate text-[12.5px] text-ink" :class="row.host ? '' : 'font-medium'">{{ row.label }}</span>
                    <div class="flex shrink-0 items-baseline gap-2.5 font-mono text-[11.5px] tabular-nums">
                      <span class="text-ink">{{ formatTrafficNumber(row.visits) }}</span>
                      <span class="w-11 text-right text-muted">{{ formatTrafficShare(row.share) }}</span>
                    </div>
                  </div>
                  <div class="mt-2 h-1 bg-line/60" aria-hidden="true">
                    <div class="h-full bg-aqua/75" :style="{ width: barWidth(row.share) }" />
                  </div>
                </li>
              </ul>
              <p v-else class="px-4 py-5 text-[12px] text-muted">Sin visitas atribuidas en este periodo.</p>
            </AdminPanel>

            <AdminPanel title="Audiencia" description="Países, dispositivos y navegadores." flush>
              <div class="divide-y divide-line">
                <section v-for="section in audienceSections" :key="section.id">
                  <h3 class="flex items-baseline justify-between gap-2 px-4 pb-1 pt-3 font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted">
                    <span>{{ section.title }}</span>
                    <span class="normal-case tracking-normal">Páginas vistas</span>
                  </h3>
                  <ul v-if="section.rows.length" class="pb-2">
                    <li
                      v-for="row in section.rows"
                      :key="row.key"
                      class="grid grid-cols-[minmax(0,1fr)_auto_3.25rem] items-baseline gap-3 px-4 py-1.5 text-[12px]"
                    >
                      <span class="truncate text-ink">{{ row.label }}</span>
                      <span class="font-mono tabular-nums text-ink">{{ formatTrafficNumber(row.pageViews) }}</span>
                      <span class="text-right font-mono text-[11px] tabular-nums text-muted">{{ formatTrafficShare(row.share) }}</span>
                    </li>
                  </ul>
                  <p v-else class="px-4 pb-3 text-[12px] text-muted">Sin datos en este periodo.</p>
                </section>
              </div>
            </AdminPanel>
          </div>
        </div>

        <AdminPanel
          title="Solicitudes y respuestas"
          description="Solicitudes recibidas por el sitio público, incluidas las que no generan una página vista."
          class="mt-3 md:mt-4"
        >
          <div class="grid gap-4 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
            <div class="min-w-0">
              <div class="grid grid-cols-2 gap-px border border-line bg-line">
                <div class="bg-page px-4 py-3">
                  <p class="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted">Errores 4xx/5xx</p>
                  <p class="mt-1.5 font-display text-[22px] font-bold leading-none tracking-[-0.02em] text-ink tabular-nums">{{ formatTrafficNumber(data.edge.errorRequests) }}</p>
                  <p class="mt-1.5 font-mono text-[11px] text-muted">{{ formatTrafficShare(data.edge.errorShare) }} del total</p>
                </div>
                <div class="bg-page px-4 py-3">
                  <p class="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted">Bots verificados</p>
                  <p class="mt-1.5 font-display text-[22px] font-bold leading-none tracking-[-0.02em] text-ink tabular-nums">{{ formatTrafficNumber(data.edge.verifiedBotRequests) }}</p>
                  <p class="mt-1.5 font-mono text-[11px] text-muted">{{ formatTrafficShare(data.edge.verifiedBotShare) }} del total</p>
                </div>
              </div>
              <p class="mt-3 text-[11.5px] leading-relaxed text-muted">
                Las solicitudes incluyen rastreadores y visitas con bloqueadores. Los bots verificados están identificados como tales.
              </p>
            </div>

            <div class="min-w-0">
              <h3 class="font-mono text-[10.5px] uppercase tracking-[0.1em] text-muted">Respuestas por código</h3>
              <ul v-if="statuses.length" class="mt-2 divide-y divide-line border border-line">
                <li v-for="row in statuses" :key="row.status" class="grid grid-cols-[3.25rem_minmax(0,1fr)_4rem_3.25rem] items-center gap-3 px-3 py-2">
                  <span class="font-mono text-[12px] tabular-nums text-ink">{{ row.status }}</span>
                  <span class="h-1 bg-line/60" aria-hidden="true">
                    <span class="block h-full" :class="statusBarClass(row.status)" :style="{ width: barWidth(row.share) }" />
                  </span>
                  <span class="text-right font-mono text-[11.5px] tabular-nums text-ink">{{ formatTrafficNumber(row.requests) }}</span>
                  <span class="text-right font-mono text-[11px] tabular-nums text-muted">{{ formatTrafficShare(row.share) }}</span>
                </li>
              </ul>
              <p v-else class="mt-2 border border-line px-3 py-4 text-[12px] text-muted">Sin respuestas registradas en este periodo.</p>
            </div>
          </div>
        </AdminPanel>

        <p class="mt-4 text-[11.5px] leading-relaxed text-muted">
          Las páginas vistas pueden ser menores que las solicitudes porque algunos navegadores bloquean la medición.
        </p>
      </template>
  </section>
</template>
