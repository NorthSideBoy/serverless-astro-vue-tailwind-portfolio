<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  CategoryScale,
  Chart as ChartJS,
  Filler,
  LineController,
  LineElement,
  LinearScale,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
  type TooltipItem,
} from 'chart.js'
import { Line } from 'vue-chartjs'
import type { TrafficRange, TrafficSeriesPoint } from '@/lib/admin/analyticsApi'
import {
  formatTrafficDate,
  formatTrafficDateLong,
  formatTrafficNumber,
} from '@/components/admin/lib/traffic'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

ChartJS.register(
  CategoryScale,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Filler,
  Tooltip,
)

const props = defineProps<{
  series: TrafficSeriesPoint[]
  range: TrafficRange
}>()

type ChartColors = {
  ink: string
  muted: string
  line: string
  lineStrong: string
  pageViews: string
  pageViewsFill: string
  visits: string
  tooltipBg: string
  fontMono: string
  fontSans: string
}

function cssVar(styles: CSSStyleDeclaration, name: string): string {
  return styles.getPropertyValue(name).trim()
}

function withAlpha(color: string, alpha: number): string {
  const value = color.trim()
  const short = /^#([0-9a-f]{3})$/i.exec(value)
  const long = /^#([0-9a-f]{6})$/i.exec(value)
  if (!short && !long) return value
  const hex = short
    ? short[1]!.split('').map((char) => char + char).join('')
    : long![1]!
  const red = Number.parseInt(hex.slice(0, 2), 16)
  const green = Number.parseInt(hex.slice(2, 4), 16)
  const blue = Number.parseInt(hex.slice(4, 6), 16)
  return `rgba(${red}, ${green}, ${blue}, ${alpha})`
}

function readColors(): ChartColors | null {
  if (typeof document === 'undefined') return null
  const styles = getComputedStyle(document.documentElement)
  const soft = cssVar(styles, '--c-soft')
  const aqua = cssVar(styles, '--c-aqua')
  const line = cssVar(styles, '--c-line')
  if (!soft || !aqua) return null
  return {
    ink: cssVar(styles, '--c-ink'),
    muted: cssVar(styles, '--c-muted'),
    line,
    lineStrong: cssVar(styles, '--c-line-strong'),
    pageViews: soft,
    pageViewsFill: withAlpha(soft, 0.12),
    visits: aqua,
    tooltipBg: cssVar(styles, '--c-sunken'),
    fontMono: cssVar(styles, '--font-mono') || '"JetBrains Mono Variable", ui-monospace, monospace',
    fontSans: cssVar(styles, '--font-sans') || '"Inter Variable", ui-sans-serif, sans-serif',
  }
}

const colors = ref<ChartColors | null>(readColors())
const reducedMotion = ref(
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
)

let observer: MutationObserver | null = null
let motionMedia: MediaQueryList | null = null

function refreshColors() {
  colors.value = readColors()
}

function onMotionChange() {
  reducedMotion.value = motionMedia?.matches ?? false
}

onMounted(() => {
  refreshColors()
  observer = new MutationObserver(refreshColors)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  motionMedia = window.matchMedia('(prefers-reduced-motion: reduce)')
  reducedMotion.value = motionMedia.matches
  motionMedia.addEventListener('change', onMotionChange)
})

onBeforeUnmount(() => {
  observer?.disconnect()
  observer = null
  motionMedia?.removeEventListener('change', onMotionChange)
  motionMedia = null
})

watch(() => props.series, () => {
  refreshColors()
})

const chartData = computed<ChartData<'line'>>(() => {
  const palette = colors.value
  return {
    labels: props.series.map((point) => point.date),
    datasets: [
      {
        label: 'Páginas vistas',
        data: props.series.map((point) => point.pageViews),
        borderColor: palette?.pageViews,
        backgroundColor: palette?.pageViewsFill,
        pointBackgroundColor: palette?.pageViews,
        pointBorderColor: palette?.pageViews,
        pointHoverBackgroundColor: palette?.pageViews,
        pointHoverBorderColor: palette?.ink,
        borderWidth: 1.75,
        pointBorderWidth: 0,
        pointRadius: props.series.length > 45 ? 0 : 2,
        pointHoverRadius: 4,
        pointHoverBorderWidth: 1,
        fill: true,
        tension: 0,
      },
      {
        label: 'Visitas',
        data: props.series.map((point) => point.visits),
        borderColor: palette?.visits,
        backgroundColor: 'transparent',
        pointBackgroundColor: palette?.visits,
        pointBorderColor: palette?.visits,
        pointHoverBackgroundColor: palette?.visits,
        pointHoverBorderColor: palette?.ink,
        borderWidth: 1.5,
        borderDash: [4, 3],
        pointBorderWidth: 0,
        pointRadius: props.series.length > 45 ? 0 : 1.75,
        pointHoverRadius: 4,
        pointHoverBorderWidth: 1,
        fill: false,
        tension: 0,
      },
    ],
  }
})

const chartOptions = computed<ChartOptions<'line'>>(() => {
  const palette = colors.value
  const tickCount = props.series.length <= 10 ? 7 : 8
  const fontMono = palette?.fontMono ?? 'monospace'
  const fontSans = palette?.fontSans ?? 'sans-serif'
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: reducedMotion.value ? false : { duration: 320, easing: 'easeOutQuart' },
    interaction: { mode: 'index', intersect: false },
    layout: { padding: { top: 4, right: 4, bottom: 0, left: 0 } },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: palette?.tooltipBg,
        borderColor: palette?.lineStrong,
        borderWidth: 1,
        cornerRadius: 0,
        padding: 10,
        boxPadding: 4,
        usePointStyle: false,
        titleColor: palette?.ink,
        bodyColor: palette?.ink,
        titleFont: { family: fontMono, size: 11, weight: 500 },
        bodyFont: { family: fontSans, size: 12, weight: 500 },
        callbacks: {
          title: (items: TooltipItem<'line'>[]) => {
            const label = items[0]?.label ?? ''
            return formatTrafficDateLong(label)
          },
          label: (item: TooltipItem<'line'>) => {
            const value = typeof item.parsed.y === 'number' ? item.parsed.y : 0
            return `${item.dataset.label ?? ''}: ${formatTrafficNumber(value)}`
          },
        },
      },
    },
    scales: {
      x: {
        grid: { display: false },
        border: { display: true, color: palette?.line },
        ticks: {
          color: palette?.muted,
          maxRotation: 0,
          autoSkip: true,
          maxTicksLimit: tickCount,
          font: { family: fontMono, size: 10.5 },
          callback: (value) => {
            const label = String(value)
            return /^\d{4}-\d{2}-\d{2}$/.test(label) ? formatTrafficDate(label) : label
          },
        },
      },
      y: {
        beginAtZero: true,
        grid: { color: palette?.line, drawTicks: false },
        border: { display: false },
        ticks: {
          color: palette?.muted,
          precision: 0,
          maxTicksLimit: 5,
          padding: 8,
          font: { family: fontMono, size: 10.5 },
          callback: (value) => formatTrafficNumber(Number(value)),
        },
      },
    },
  }
})

const ariaLabel = computed(() => {
  const totalPages = props.series.reduce((sum, point) => sum + point.pageViews, 0)
  const totalVisits = props.series.reduce((sum, point) => sum + point.visits, 0)
  const rangeLabel = { '7d': '7 días', '30d': '30 días', '90d': '90 días' }[props.range]
  return `Evolución diaria durante los últimos ${rangeLabel}: ${formatTrafficNumber(totalPages)} páginas vistas y ${formatTrafficNumber(totalVisits)} visitas.`
})
</script>

<template>
  <div class="min-w-0">
    <div class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11.5px] text-muted" aria-hidden="true">
        <span class="inline-flex items-center gap-1.5">
          <span class="h-[2px] w-4" :style="{ backgroundColor: colors?.pageViews || 'var(--c-soft)' }" />
          Páginas vistas
        </span>
        <span class="inline-flex items-center gap-1.5">
          <span class="w-4 border-t-2 border-dashed" :style="{ borderColor: colors?.visits || 'var(--c-aqua)' }" />
          Visitas
        </span>
      </div>
      <span class="font-mono text-[10.5px] uppercase tracking-[0.08em] text-muted">Serie diaria · UTC</span>
    </div>

    <div class="relative mt-3 h-[250px] w-full sm:h-[290px]" role="img" :aria-label="ariaLabel">
      <Line v-if="colors" :data="chartData" :options="chartOptions" />
    </div>

    <details class="group mt-3 border-t border-line pt-2.5">
      <summary class="flex cursor-pointer list-none items-center gap-1.5 text-[11.5px] text-muted transition hover:text-ink [&::-webkit-details-marker]:hidden">
        <UiIcon name="chevron-down" :size="12" class="transition group-open:rotate-180" />
        Ver datos diarios
      </summary>
      <div class="admin-scroll mt-2 max-h-60 overflow-auto border border-line">
        <table class="w-full border-collapse text-left text-[11.5px]">
          <caption class="sr-only">Páginas vistas y visitas por día</caption>
          <thead class="sticky top-0 bg-section text-[10.5px] uppercase tracking-[0.08em] text-muted">
            <tr class="border-b border-line">
              <th scope="col" class="px-3 py-2 font-mono font-medium">Día</th>
              <th scope="col" class="px-3 py-2 text-right font-mono font-medium">Páginas vistas</th>
              <th scope="col" class="px-3 py-2 text-right font-mono font-medium">Visitas</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-line">
            <tr v-for="point in series" :key="point.date">
              <th scope="row" class="px-3 py-1.5 font-mono font-normal text-ink">{{ formatTrafficDateLong(point.date) }}</th>
              <td class="px-3 py-1.5 text-right font-mono tabular-nums text-ink">{{ formatTrafficNumber(point.pageViews) }}</td>
              <td class="px-3 py-1.5 text-right font-mono tabular-nums text-muted">{{ formatTrafficNumber(point.visits) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </details>
  </div>
</template>
