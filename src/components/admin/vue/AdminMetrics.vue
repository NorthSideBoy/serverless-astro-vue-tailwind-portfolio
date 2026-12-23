<script setup lang="ts">
import { ref } from 'vue'
import TrafficSection from './metrics/TrafficSection.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const trafficRef = ref<InstanceType<typeof TrafficSection> | null>(null)
const refreshing = ref(false)

async function refreshAll() {
  if (refreshing.value) return
  refreshing.value = true
  try {
    await trafficRef.value?.reload()
  } finally {
    refreshing.value = false
  }
}
</script>

<template>
  <div class="admin-scroll h-full overflow-y-auto">
    <div class="mx-auto w-full max-w-[92rem] px-4 py-4 md:px-6 md:py-6">
      <header class="admin-masthead relative isolate overflow-hidden border-b border-line pb-4 md:pb-5">
        <div class="admin-masthead-field dot-field dot-field--mark" aria-hidden="true" />
        <div class="relative flex flex-wrap items-end justify-between gap-3 md:gap-4">
          <div class="min-w-0">
            <h1 class="font-display text-[25px] font-bold leading-tight tracking-[-0.03em] text-ink md:text-[34px]">Métricas</h1>
            <p class="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-muted">
              Tráfico, audiencia y origen de las visitas del sitio público.
            </p>
          </div>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="refreshing" @click="refreshAll">
            <Spinner v-if="refreshing" size="xs" /><UiIcon v-else name="refresh-cw" :size="12" />
            {{ refreshing ? 'Actualizando…' : 'Actualizar' }}
          </button>
        </div>
      </header>

      <TrafficSection ref="trafficRef" class="mt-4 md:mt-5" />
    </div>
  </div>
</template>
