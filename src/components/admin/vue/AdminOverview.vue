<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { computeHealth } from '@/components/admin/lib/health'
import { collectionConfigs, type ModuleKey } from '@/components/admin/lib/collections'
import { buildSiteMap } from '@/components/admin/lib/siteMap'
import { formatRelative } from '@/components/admin/lib/format'
import { downloadBackup } from '@/lib/admin/repository'
import { describeAdminError } from '@/lib/admin/errors'
import { publishNow as requestPublish } from '@/lib/admin/publisherApi'
import type { IconName } from '@/components/ui/icon-names'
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
const publishBusy = ref(false)
const publishMessage = ref('')
const publishError = ref(false)
const publishStatus = computed(() => store.publishStatus.value)
const publishLoading = computed(() => store.publishStatusLoading.value)
const publishStatusError = computed(() => store.publishStatusError.value)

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
  if (!items.length) return 'Sin pendientes editoriales.'
  const titles = items.slice(0, 4).map((item) => item.title.charAt(0).toLowerCase() + item.title.slice(1))
  const rest = items.length > 4 ? ` y ${items.length - 4} más` : ''
  return `${titles.join(' · ')}${rest}.`
})

const headerSummary = computed(() => hasPendingChanges.value
  ? `${editorialSummary.value} Hay cambios guardados sin publicar.`
  : editorialSummary.value)

const publishState = computed<{
  label: string
  detail: string
  tone: 'pending' | 'live' | 'muted'
  icon: IconName
}>(() => {
  if (publishLoading.value && !publishStatus.value) {
    return {
      label: 'Comprobando cambios…',
      detail: 'Comparando el contenido guardado con la última compilación.',
      tone: 'muted',
      icon: 'refresh-cw',
    }
  }
  if (publishStatus.value?.pendingChanges === true) {
    return {
      label: 'Cambios guardados sin publicar',
      detail: 'Publica para compilar el contenido guardado. Los borradores no se publican.',
      tone: 'pending',
      icon: 'circle-dot',
    }
  }
  if (publishStatus.value?.pendingChanges === false) {
    return {
      label: 'Sin cambios pendientes',
      detail: 'La última compilación ya incluye todo el contenido guardado.',
      tone: 'live',
      icon: 'circle-check',
    }
  }
  return {
    label: 'Estado de publicación sin comprobar',
    detail: 'No se pudo comparar el contenido guardado con la última compilación. Puedes publicar igualmente.',
    tone: 'muted',
    icon: 'circle-exclamation-point',
  }
})

const publishIconClass = computed(() => ({
  pending: 'text-soft',
  live: 'text-status',
  muted: 'text-muted',
}[publishState.value.tone]))

async function exportBackup(includePii = false) {
  backupBusy.value = true
  backupMessage.value = ''
  backupError.value = false
  try {
    await downloadBackup({ includePii })
    backupMessage.value = includePii
      ? 'Copia completa descargada. Contiene datos personales; guárdala en un lugar privado.'
      : 'Copia editorial descargada. No incluye reseñas ni datos de visitantes.'
  } catch (cause) {
    backupError.value = true
    backupMessage.value = describeAdminError(cause, 'No se pudo descargar la copia.')
  } finally {
    backupBusy.value = false
  }
}

async function loadPublishStatus(silent = true): Promise<void> {
  await store.loadPublishStatus(true)
  if (store.publishStatusError.value && !silent) {
    publishError.value = true
    publishMessage.value = 'No se pudo consultar el estado de publicación.'
  }
}

async function publishSite(): Promise<void> {
  if (publishBusy.value) return
  publishBusy.value = true
  publishMessage.value = ''
  publishError.value = false
  try {
    const result = await requestPublish()
    publishMessage.value = result.alreadyExists
      ? 'Ya hay una publicación en curso.'
      : 'Publicación solicitada. El sitio se actualizará cuando termine la compilación.'
    await store.loadPublishStatus(true)
  } catch (cause) {
    publishError.value = true
    publishMessage.value = describeAdminError(cause, 'No se pudo solicitar la publicación.')
  } finally {
    publishBusy.value = false
  }
}

function navigateFromMap(module: ModuleKey, id?: string | null) {
  emit('navigate', module, id)
}

onMounted(() => {
  void store.loadPublishStatus()
})
</script>

<template>
  <div class="mx-auto w-full max-w-[92rem] px-4 py-4 md:px-6 md:py-6">
    <header class="admin-masthead relative isolate overflow-hidden border-b border-line pb-4 md:pb-5">
      <div class="admin-masthead-field dot-field dot-field--mark" aria-hidden="true" />
      <div class="relative flex flex-wrap items-end justify-between gap-3 md:gap-4">
        <div class="min-w-0">
          <p class="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Archivo editorial</p>
          <h1 class="mt-1.5 font-display text-[25px] font-bold leading-tight tracking-[-0.03em] text-ink md:text-[34px]">Estado del sitio</h1>
          <p class="mt-2 max-w-[68ch] text-[13px] leading-relaxed text-muted" role="status">{{ headerSummary }}</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <template v-if="hasPendingChanges">
            <button type="button" class="admin-btn admin-btn--primary" :disabled="publishBusy" @click="publishSite">
              <Spinner v-if="publishBusy" size="xs" tone="on-primary" /><UiIcon v-else name="upload" :size="14" />
              {{ publishBusy ? 'Solicitando…' : 'Publicar ahora' }}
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
          <AdminPanel title="Bandeja" description="Lo que espera tu revisión." flush>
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
            <div v-else class="p-3"><AdminEmptyState compact icon="check-check" title="Todo al día" /></div>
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
                <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="publishBusy" @click="publishSite">
                  <Spinner v-if="publishBusy" size="xs" /><UiIcon v-else name="upload" :size="13" />
                  {{ publishBusy ? 'Solicitando…' : hasPendingChanges ? 'Publicar ahora' : 'Publicar de todos modos' }}
                </button>
                <button
                  v-if="publishStatusError || (publishStatus && publishStatus.pendingChanges === null && publishStatus.state.fingerprint)"
                  type="button"
                  class="admin-btn admin-btn--quiet admin-btn--sm"
                  :disabled="publishLoading"
                  @click="loadPublishStatus(false)"
                >
                  {{ publishLoading ? 'Comprobando…' : 'Reintentar comprobación' }}
                </button>
              </div>

              <p v-if="publishMessage" class="text-[12px] leading-relaxed" :class="publishError ? 'text-danger' : 'text-[color:var(--admin-status-ink)]'" role="status">{{ publishMessage }}</p>
              <p v-if="publishStatus?.state.lastBuildAt" class="text-[12px] text-muted">
                Última solicitud: {{ formatRelative(publishStatus.state.lastBuildAt) }}.
              </p>
              <p v-else-if="publishStatus?.state.checkedAt" class="text-[12px] text-muted">
                Última revisión: {{ formatRelative(publishStatus.state.checkedAt) }}.
              </p>
              <p class="text-[12px] leading-relaxed text-muted">Guardar no publica. La revisión automática comprueba cambios cada 10 minutos.</p>
            </div>
          </AdminPanel>

          <AdminPanel title="Herramientas del archivo">
            <div class="grid gap-2.5">
              <div class="flex flex-wrap items-center gap-2">
                <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="backupBusy" @click="exportBackup(false)">
                  <Spinner v-if="backupBusy" size="xs" /><UiIcon v-else name="download" :size="13" />
                  {{ backupBusy ? 'Preparando copia…' : 'Copia editorial sin datos personales' }}
                </button>
                <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="backupBusy" @click="fullBackupOpen = true">
                  <UiIcon name="database" :size="13" /> Copia completa con datos personales
                </button>
              </div>
              <p v-if="backupMessage" class="text-[12px] leading-relaxed" :class="backupError ? 'text-danger' : 'text-[color:var(--admin-status-ink)]'" role="status">{{ backupMessage }}</p>
              <div class="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <p class="text-[12px] text-muted">Última carga: <span class="text-ink">{{ store.lastSyncedAt.value ? formatRelative(store.lastSyncedAt.value) : 'pendiente' }}</span></p>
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
