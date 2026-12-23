<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { computeHealth } from '@/components/admin/lib/health'
import { collectionConfigs, type ModuleKey } from '@/components/admin/lib/collections'
import { buildSiteMap } from '@/components/admin/lib/siteMap'
import { describePublishStatus } from '@/components/admin/lib/publish'
import { formatRelative } from '@/components/admin/lib/format'
import { downloadBackup } from '@/lib/admin/download'
import { describeAdminError } from '@/lib/admin/errors'
import AdminPanel from './ui/AdminPanel.vue'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminSkeleton from './ui/AdminSkeleton.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import AdminDialog from './ui/AdminDialog.vue'
import AdminSiteMap from './AdminSiteMap.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const emit = defineEmits<{
  navigate: [module: ModuleKey, id?: string | null]
  create: [collection: 'articles' | 'projects']
}>()

const store = useAdminStore()
const backupBusy = ref(false)
const backupMessage = ref('')
const backupError = ref(false)
const fullBackupOpen = ref(false)
const publishStatus = computed(() => store.publishStatus.value)
const publishLoading = computed(() => store.publishStatusLoading.value)
const publishStatusError = computed(() => store.publishStatusError.value)
const publishBusy = computed(() => store.publishRequestBusy.value)
const publishResult = computed(() => store.publishResult.value)
const publishCheckedAt = computed(() => store.publishStatusCheckedAt.value)
const clockTick = ref(Date.now())
let clockTimer: number | undefined

const health = computed(() => computeHealth(store.records, store.messagesUnread.value, store.states))
const siteMap = computed(() => buildSiteMap(store.records, health.value.invalid))
const loading = computed(() => store.overviewLoading.value && !store.lastSyncedAt.value)
const hasLoadError = computed(() => Object.values(store.states).some((state) => state.status === 'error'))
const failedCollections = computed(() => Object.entries(store.states)
  .filter(([, state]) => state.status === 'error')
  .map(([name]) => name === 'forms' ? 'mensajes' : (collectionConfigs[name as keyof typeof collectionConfigs]?.label ?? name)))

const hasPendingChanges = computed(() => store.publishStatus.value?.pendingChanges === true)

const editorialSummary = computed(() => {
  const items = health.value.attention
  if (!items.length) return 'Sin pendientes.'
  const titles = items.slice(0, 4).map((item) => item.title.charAt(0).toLowerCase() + item.title.slice(1))
  const rest = items.length > 4 ? ` y ${items.length - 4} más` : ''
  return `${titles.join(' · ')}${rest}.`
})

const headerSummary = computed(() => hasPendingChanges.value
  ? `${editorialSummary.value} Hay cambios guardados sin publicar.`
  : editorialSummary.value)

const publishState = computed(() => {
  void clockTick.value
  return describePublishStatus({
    status: publishStatus.value,
    loading: publishLoading.value,
    error: publishStatusError.value,
    lastSuccessAt: publishCheckedAt.value,
    now: clockTick.value,
  })
})

const publishIconClass = computed(() => ({
  pending: 'text-soft',
  live: 'text-status',
  muted: 'text-muted',
}[publishState.value.tone]))

const retryLabel = computed(() => publishLoading.value
  ? 'Comprobando…'
  : publishState.value.kind === 'unknown-no-baseline'
    || publishState.value.kind === 'requested'
    || publishState.value.kind === 'outdated'
    ? 'Comprobar de nuevo'
    : 'Reintentar comprobación')

const publishHelp = computed(() => publishState.value.kind === 'up-to-date'
  ? 'Solicita una publicación aunque no se hayan detectado cambios.'
  : undefined)

const publishCooldownSeconds = computed(() => {
  void clockTick.value
  const until = store.publishCooldownUntil.value
  if (!until) return 0
  return Math.max(0, Math.ceil((until - clockTick.value) / 1000))
})

const publishDisabled = computed(() => publishBusy.value || publishCooldownSeconds.value > 0)
const publishButtonLabel = computed(() => publishBusy.value
  ? 'Solicitando…'
  : publishCooldownSeconds.value > 0
    ? `Espera ${publishCooldownSeconds.value} s`
    : 'Publicar ahora')
const publishButtonTitle = computed(() => publishCooldownSeconds.value > 0
  ? `Podrás volver a publicar en ${publishCooldownSeconds.value} s.`
  : publishHelp.value)

const publishTimestamp = computed(() => {
  void clockTick.value
  const status = publishStatus.value
  if (status?.state.lastBuildAt) return `Última publicación solicitada: ${formatRelative(status.state.lastBuildAt)}.`
  if (status?.state.checkedAt) return `Última revisión automática: ${formatRelative(status.state.checkedAt)}.`
  if (publishCheckedAt.value) return `Estado comprobado: ${formatRelative(new Date(publishCheckedAt.value))}.`
  return ''
})

async function exportBackup(includePii = false) {
  backupBusy.value = true
  backupMessage.value = ''
  backupError.value = false
  try {
    await downloadBackup({ includePii })
    backupMessage.value = includePii
      ? 'Copia completa descargada. Contiene datos personales; guárdala en un lugar privado.'
      : 'Copia descargada. No incluye reseñas ni datos de visitantes.'
  } catch (cause) {
    backupError.value = true
    backupMessage.value = describeAdminError(cause, 'No se pudo descargar la copia.')
  } finally {
    backupBusy.value = false
  }
}

async function loadPublishStatus(): Promise<void> {
  await store.loadPublishStatus(true)
}

async function publishSite(): Promise<void> {
  await store.requestPublish()
}

function navigateFromMap(module: ModuleKey, id?: string | null) {
  emit('navigate', module, id)
}

onMounted(() => {
  clockTimer = window.setInterval(() => { clockTick.value = Date.now() }, 1_000)
})

onBeforeUnmount(() => {
  window.clearInterval(clockTimer)
})

</script>

<template>
  <div class="mx-auto w-full max-w-[92rem] px-4 py-4 md:px-6 md:py-6">
    <header class="admin-masthead relative isolate overflow-hidden border-b border-line pb-4 md:pb-5">
      <div class="admin-masthead-field dot-field dot-field--mark" aria-hidden="true" />
      <div class="relative flex flex-wrap items-end justify-between gap-3 md:gap-4">
        <div class="min-w-0">
          <p class="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Administración del sitio</p>
          <h1 class="mt-1.5 font-display text-[25px] font-bold leading-tight tracking-[-0.03em] text-ink md:text-[34px]">Estado del sitio</h1>
          <p class="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-muted" role="status">{{ headerSummary }}</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <template v-if="publishState.primary && publishState.canPublish">
            <button type="button" class="admin-btn admin-btn--primary" :disabled="publishDisabled" :title="publishButtonTitle" @click="publishSite">
              <Spinner v-if="publishBusy" size="xs" tone="on-primary" /><UiIcon v-else name="upload" :size="14" />
              {{ publishButtonLabel }}
            </button>
            <button type="button" class="admin-btn admin-btn--ghost" @click="emit('create', 'articles')"><UiIcon name="plus" :size="14" /> Nuevo artículo</button>
          </template>
          <button v-else type="button" class="admin-btn admin-btn--primary" @click="emit('create', 'articles')"><UiIcon name="plus" :size="14" /> Nuevo artículo</button>
          <button type="button" class="admin-btn admin-btn--ghost" @click="emit('create', 'projects')"><UiIcon name="plus" :size="14" /> Nuevo proyecto</button>
        </div>
      </div>
    </header>

    <div v-if="loading" class="mt-5">
      <p class="mb-3 flex items-center justify-center gap-2 text-[13px] text-muted" role="status"><Spinner size="sm" /> Cargando el estado del sitio…</p>
      <AdminSkeleton :rows="5" />
    </div>
    <template v-else>
      <p v-if="hasLoadError" class="mt-4 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger" role="alert">
        No se pudieron cargar {{ failedCollections.join(', ') }}.
        <button type="button" class="ml-2 underline" @click="store.loadAll(true)">Reintentar</button>
      </p>

      <div class="mt-4 grid items-start gap-3 md:mt-5 md:gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(20rem,0.85fr)]">
        <AdminSiteMap
          class="admin-overview-map"
          :chapters="siteMap.chapters"
          :global="siteMap.global"
          :checks="health.checks"
          @navigate="navigateFromMap"
        />

        <div class="admin-overview-rail space-y-3 md:space-y-4">
          <AdminPanel title="Bandeja" description="Reseñas pendientes, mensajes sin leer y contenido con avisos." flush>
            <div v-if="health.attention.length" class="divide-y divide-line">
              <button
                v-for="item in health.attention"
                :key="item.id"
                type="button"
                class="flex w-full items-start gap-3 px-4 py-2.5 text-left transition hover:bg-panel/25 sm:py-3"
                @click="emit('navigate', item.module, item.recordId)"
              >
                <span class="mt-1.5 h-2 w-2 shrink-0" :class="item.tone === 'danger' ? 'bg-danger' : item.tone === 'pending' ? 'bg-soft' : 'bg-muted/60'" aria-hidden="true" />
                <span class="min-w-0 flex-1">
                  <span class="block text-[13px] font-semibold text-ink">{{ item.title }}</span>
                  <span v-if="item.detail" class="mt-0.5 block text-[12px] leading-relaxed text-muted">{{ item.detail }}</span>
                </span>
                <UiIcon name="arrow-right" :size="14" class="mt-1 shrink-0 text-muted" />
              </button>
            </div>
            <div v-else class="p-3"><AdminEmptyState compact icon="check-check" title="Sin pendientes" /></div>
          </AdminPanel>

          <AdminPanel title="Publicación">
            <div class="space-y-3">
              <div class="flex items-start gap-2.5">
                <UiIcon :name="publishState.icon" :size="15" class="mt-0.5 shrink-0" :class="publishIconClass" />
                <span class="min-w-0">
                  <span class="block text-[13px] font-semibold text-ink">{{ publishState.label }}</span>
                  <span class="mt-0.5 block text-[12px] leading-relaxed text-muted">{{ publishState.detail }}</span>
                </span>
              </div>

              <div class="flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <button
                  v-if="publishState.canPublish"
                  type="button"
                  :class="publishState.primary ? 'admin-btn admin-btn--primary admin-btn--sm' : 'admin-btn admin-btn--ghost admin-btn--sm'"
                  :disabled="publishDisabled"
                  :title="publishButtonTitle"
                  @click="publishSite"
                >
                  <Spinner v-if="publishBusy" size="xs" :tone="publishState.primary ? 'on-primary' : 'default'" /><UiIcon v-else name="upload" :size="13" />
                  {{ publishButtonLabel }}
                </button>
                <button
                  v-if="publishState.canRetry"
                  type="button"
                  class="admin-btn admin-btn--quiet admin-btn--sm"
                  :disabled="publishLoading"
                  @click="loadPublishStatus"
                >
                  {{ retryLabel }}
                </button>
              </div>

              <p v-if="publishResult" class="text-[12px] leading-relaxed" :class="publishResult.error ? 'text-danger' : 'text-[color:var(--admin-status-ink)]'" role="status">{{ publishResult.message }}</p>
              <p v-if="publishTimestamp" class="text-[12px] text-muted">{{ publishTimestamp }}</p>
              <p class="text-[12px] leading-relaxed text-muted">Guardar no publica. La publicación automática se ejecuta cada 10 minutos si hay cambios sin publicar.</p>
            </div>
          </AdminPanel>

          <AdminPanel title="Datos y copias">
            <div class="grid gap-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="backupBusy" @click="exportBackup(false)">
                  <Spinner v-if="backupBusy" size="xs" /><UiIcon v-else name="download" :size="13" />
                  {{ backupBusy ? 'Preparando copia…' : 'Copia de contenido sin datos personales' }}
                </button>
                <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="backupBusy" @click="fullBackupOpen = true">
                  <UiIcon name="database" :size="13" /> Copia completa con datos personales
                </button>
              </div>
              <p v-if="backupMessage" class="text-[12px] leading-relaxed" :class="backupError ? 'text-danger' : 'text-[color:var(--admin-status-ink)]'" role="status">{{ backupMessage }}</p>
              <div class="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <p class="text-[12px] text-muted">Última actualización: <span class="text-ink">{{ store.lastSyncedAt.value ? formatRelative(store.lastSyncedAt.value) : 'pendiente' }}</span></p>
                <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="store.overviewLoading.value" @click="store.loadAll(true)">
                  <Spinner v-if="store.overviewLoading.value" size="xs" /><UiIcon v-else name="refresh-cw" :size="12" />
                  {{ store.overviewLoading.value ? 'Actualizando…' : 'Actualizar datos' }}
                </button>
              </div>
            </div>
          </AdminPanel>
        </div>
      </div>
    </template>

    <AdminDialog
      :open="fullBackupOpen"
      title="Copia completa con datos personales"
      description="Incluye reseñas, correos y fotos de perfil."
      size="sm"
      @close="fullBackupOpen = false"
    >
      <p class="text-[13px] leading-relaxed text-muted">
        El archivo incluirá datos personales de visitantes y reseñas pendientes. Guárdalo en un lugar privado y bórralo cuando ya no lo necesites.
      </p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="fullBackupOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="backupBusy" @click="fullBackupOpen = false; exportBackup(true)">
          Descargar copia completa
        </button>
      </template>
    </AdminDialog>
  </div>
</template>

<style scoped>
.admin-masthead-field {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}

.admin-overview-rail {
  order: -1;
}

@media (min-width: 1280px) {
  .admin-overview-rail {
    order: 0;
  }
}
</style>
