<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { computeHealth } from '@/components/admin/lib/health'
import { collectionConfigs, type ModuleKey } from '@/components/admin/lib/collections'
import { asRecord, asString } from '@/components/admin/lib/shared'
import { formatDate, formatRelative } from '@/components/admin/lib/format'
import { downloadBackup } from '@/lib/admin/repository'
import { describeAdminError } from '@/lib/admin/errors'
import { fetchPublishStatus, publishNow as requestPublish, type PublishStatus } from '@/lib/admin/publisherApi'
import type { IconName } from '@/components/ui/icon-names'
import AdminPanel from './ui/AdminPanel.vue'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminSkeleton from './ui/AdminSkeleton.vue'
import AdminSpinner from './ui/AdminSpinner.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import AdminDialog from './ui/AdminDialog.vue'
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
const publishStatus = ref<PublishStatus | null>(null)

const health = computed(() => computeHealth(store.records, store.messagesUnread.value, store.states))
const loading = computed(() => store.overviewLoading.value && !store.lastSyncedAt.value)
const hasLoadError = computed(() => Object.values(store.states).some((state) => state.status === 'error'))
const failedCollections = computed(() => Object.entries(store.states)
  .filter(([, state]) => state.status === 'error')
  .map(([name]) => name === 'forms' ? 'mensajes' : (collectionConfigs[name as keyof typeof collectionConfigs]?.label ?? name)))

const recentArticles = computed(() => {
  return [...store.records.articles]
    .filter((row) => asRecord(row.data).status === 'published')
    .sort((a, b) => asString(asRecord(b.data).updatedAt).localeCompare(asString(asRecord(a.data).updatedAt)))
    .slice(0, 5)
})

const metrics = computed<{
  label: string
  value: number
  tone: 'pending' | 'live' | 'info' | 'danger' | 'muted'
  unavailable: boolean
  module: ModuleKey
  icon: IconName
  activeLabel: string
}[]>(() => [
  { label: 'Reseñas por moderar', value: health.value.metrics.reviewsPending, tone: health.value.metrics.reviewsPending ? 'pending' : 'live', unavailable: health.value.unavailable.reviews, module: 'reviews', icon: 'star', activeLabel: 'Por moderar' },
  { label: 'Artículos en borrador', value: health.value.metrics.articlesDraft, tone: health.value.metrics.articlesDraft ? 'info' : 'live', unavailable: health.value.unavailable.articles, module: 'articles', icon: 'file-text', activeLabel: 'En borrador' },
  { label: 'Mensajes sin leer', value: health.value.metrics.messagesUnread, tone: health.value.metrics.messagesUnread ? 'pending' : 'live', unavailable: health.value.unavailable.messages, module: 'forms', icon: 'inbox', activeLabel: 'Sin leer' },
  { label: 'Registros con errores', value: health.value.metrics.invalidRecords, tone: health.value.metrics.invalidRecords ? 'danger' : 'live', unavailable: health.value.unavailable.invalid, module: health.value.invalid[0]?.collection ?? 'inicio', icon: 'database', activeLabel: 'Revisar' },
])

const totalRecords = computed(() => {
  const collections = Object.keys(collectionConfigs) as (keyof typeof collectionConfigs)[]
  return collections.reduce((total, key) => total + store.records[key].length, 0)
})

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
  try {
    publishStatus.value = await fetchPublishStatus()
  } catch (cause) {
    if (!silent) {
      publishError.value = true
      publishMessage.value = describeAdminError(cause, 'No se pudo consultar el estado de publicación.')
    }
  }
}

async function publishSite(): Promise<void> {
  publishBusy.value = true
  publishMessage.value = ''
  publishError.value = false
  try {
    const result = await requestPublish()
    publishMessage.value = result.alreadyExists
      ? 'Ya hay una compilación en curso. El sitio se actualizará al terminar.'
      : 'Compilación solicitada. El sitio se actualizará en unos minutos.'
    await loadPublishStatus()
  } catch (cause) {
    publishError.value = true
    publishMessage.value = describeAdminError(cause, 'No se pudo solicitar la publicación.')
  } finally {
    publishBusy.value = false
  }
}

onMounted(() => {
  void loadPublishStatus()
})

function articleTitle(row: { data: Record<string, unknown> }): string {
  const translations = asRecord(row.data.translations)
  const es = asRecord(translations.es)
  const en = asRecord(translations.en)
  return asString(es.title) || asString(en.title) || String(row.data.id ?? 'Artículo')
}
</script>

<template>
  <div class="mx-auto w-full max-w-[92rem] px-4 py-5 md:px-6 md:py-6">
    <header class="flex flex-wrap items-end justify-between gap-4 border-b border-line pb-4">
      <div>
        <p class="mono-label text-muted">Archivo editorial</p>
        <h2 class="mt-2 font-display text-[26px] font-bold tracking-[-0.03em] text-ink md:text-[32px]">Estado del contenido</h2>
        <p class="mt-2 max-w-[64ch] text-[13px] leading-relaxed text-muted">
          {{ totalRecords }} registros editoriales.
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <button type="button" class="admin-btn admin-btn--primary" @click="emit('create', 'articles')"><UiIcon name="plus" :size="14" /> Nuevo artículo</button>
        <button type="button" class="admin-btn admin-btn--ghost" @click="emit('create', 'projects')"><UiIcon name="plus" :size="14" /> Nuevo proyecto</button>
      </div>
    </header>

    <div v-if="loading" class="mt-5">
       <p class="flex items-center justify-center gap-2 text-[13px] text-muted" role="status"><AdminSpinner /> Cargando el estado del contenido…</p>
      <AdminSkeleton :rows="5" />
    </div>
    <template v-else>
      <p v-if="hasLoadError" class="mt-4 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger" role="alert">
        No se pudieron cargar {{ failedCollections.join(', ') }}.
        <button type="button" class="ml-2 underline" @click="store.loadAll(true)">Reintentar</button>
      </p>

      <div class="mt-5 grid gap-px border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        <button v-for="metric in metrics" :key="metric.label" type="button" class="group bg-page px-4 py-4 text-left transition hover:bg-panel/45" @click="emit('navigate', metric.module)">
          <span class="flex items-center justify-between gap-2">
            <span class="font-mono text-[10px] uppercase tracking-[0.1em] text-muted">{{ metric.label }}</span>
            <UiIcon :name="metric.icon" :size="14" class="text-muted transition group-hover:text-soft" />
          </span>
          <span class="mt-2 flex items-baseline gap-2">
            <strong class="font-display text-[30px] font-bold leading-none text-ink">{{ metric.unavailable ? '—' : metric.value }}</strong>
            <AdminStatusBadge :label="metric.unavailable ? 'Sin datos' : metric.value ? metric.activeLabel : 'Al día'" :tone="metric.unavailable ? 'muted' : metric.tone" />
          </span>
        </button>
      </div>

      <div class="mt-5 grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <AdminPanel title="Requiere atención" description="Pendientes antes de publicar.">
          <div v-if="health.attention.length" class="divide-y divide-line">
            <button v-for="item in health.attention" :key="item.id" type="button" class="flex w-full items-start gap-3 px-1 py-3 text-left transition hover:bg-panel/25 md:px-2" @click="emit('navigate', item.module, item.recordId)">
              <span class="mt-1.5 h-2 w-2 shrink-0" :class="item.tone === 'danger' ? 'bg-danger' : item.tone === 'pending' ? 'bg-soft' : 'bg-muted/60'" aria-hidden="true" />
              <span class="min-w-0 flex-1">
                <span class="block text-[13px] font-semibold text-ink">{{ item.title }}</span>
                <span class="mt-0.5 block text-[12px] leading-relaxed text-muted">{{ item.detail }}</span>
              </span>
              <UiIcon name="arrow-right" :size="14" class="mt-1 shrink-0 text-muted" />
            </button>
          </div>
          <AdminEmptyState v-else compact icon="check-check" title="Nada requiere atención" description="No hay pendientes de moderación ni registros con errores." />
        </AdminPanel>

        <div class="space-y-4">
          <AdminPanel title="Antes de publicar" description="La publicación reconstruye y despliega el sitio en Cloudflare.">
            <ul class="space-y-2">
              <li v-for="check in health.checks" :key="check.id" class="flex items-start gap-2.5">
                <UiIcon :name="check.state === 'ok' ? 'circle-check' : 'circle-exclamation-point'" :size="15" class="mt-0.5 shrink-0" :class="check.state === 'ok' ? 'text-status' : 'text-soft'" />
                <span class="min-w-0">
                  <span class="block text-[12px] font-semibold text-ink">{{ check.label }}</span>
                  <span class="mt-0.5 block text-[12px] leading-relaxed text-muted">{{ check.detail }}</span>
                </span>
              </li>
            </ul>
            <div class="mt-4 grid gap-2 border-t border-line pt-3">
              <button type="button" class="admin-btn admin-btn--primary admin-btn--sm admin-btn--start" :disabled="publishBusy" @click="publishSite">
                 <AdminSpinner v-if="publishBusy" small on-primary /><UiIcon v-else name="upload" :size="13" /> {{ publishBusy ? 'Solicitando compilación…' : 'Publicar ahora' }}
              </button>
              <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm admin-btn--start" :disabled="backupBusy" @click="exportBackup(false)">
                 <AdminSpinner v-if="backupBusy" small /><UiIcon v-else name="download" :size="13" /> {{ backupBusy ? 'Preparando copia…' : 'Copia editorial sin datos personales' }}
              </button>
              <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm admin-btn--start" :disabled="backupBusy" @click="fullBackupOpen = true">
                <UiIcon name="database" :size="13" /> Copia completa con datos personales
              </button>
              <p v-if="publishMessage" class="text-[12px] leading-relaxed" :class="publishError ? 'text-danger' : 'text-[color:var(--admin-status-ink)]'" role="status">{{ publishMessage }}</p>
              <p v-if="publishStatus?.state.lastBuildAt" class="text-[12px] leading-relaxed text-muted">
                Última compilación solicitada: {{ formatRelative(publishStatus.state.lastBuildAt) }}.
              </p>
              <p v-else-if="publishStatus?.state.checkedAt" class="text-[12px] leading-relaxed text-muted">
                Contenido revisado: {{ formatRelative(publishStatus.state.checkedAt) }}.
              </p>
              <p v-if="backupMessage" class="text-[12px] leading-relaxed" :class="backupError ? 'text-danger' : 'text-[color:var(--admin-status-ink)]'" role="status">{{ backupMessage }}</p>
              <p class="text-[12px] leading-relaxed text-muted">La compilación automática revisa Firestore cada 10 minutos. “Publicar ahora” fuerza una compilación inmediata.</p>
            </div>
          </AdminPanel>

          <AdminPanel title="Sincronización" description="Actualiza si cambiaste datos fuera del panel.">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <p class="text-[12px] text-muted">Última carga: <span class="text-ink">{{ store.lastSyncedAt.value ? formatRelative(store.lastSyncedAt.value) : 'pendiente' }}</span></p>
              <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="store.overviewLoading.value" @click="store.loadAll(true)">
                 <AdminSpinner v-if="store.overviewLoading.value" small /><UiIcon v-else name="refresh-cw" :size="12" /> {{ store.overviewLoading.value ? 'Actualizando…' : 'Actualizar' }}
              </button>
            </div>
          </AdminPanel>
        </div>
      </div>

      <div class="mt-4 grid gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <AdminPanel title="Artículos publicados recientes" description="Ordenados por fecha de actualización." flush>
          <div v-if="recentArticles.length" class="divide-y divide-line">
            <button v-for="row in recentArticles" :key="row.id" type="button" class="flex w-full items-center gap-3 px-4 py-3 text-left transition hover:bg-panel/25" @click="emit('navigate', 'articles', row.id)">
              <span class="min-w-0 flex-1">
                <span class="block truncate text-[12.5px] font-semibold text-ink">{{ articleTitle(row) }}</span>
                <span class="mt-0.5 block font-mono text-[10px] uppercase tracking-[0.06em] text-muted">{{ row.id }} · {{ formatDate(asRecord(row.data).updatedAt) }}</span>
              </span>
              <UiIcon name="arrow-right" :size="13" class="shrink-0 text-muted" />
            </button>
          </div>
          <div v-else class="p-3"><AdminEmptyState compact icon="file-text" title="Sin artículos publicados" description="Publica un artículo para verlo aquí." /></div>
        </AdminPanel>

        <AdminPanel title="Accesos rápidos">
          <div class="grid gap-2">
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--start" @click="emit('navigate', 'reviews')"><UiIcon name="star" :size="14" /> Moderar reseñas <span class="ml-auto font-mono text-[10px] text-muted">{{ health.unavailable.reviews ? '—' : health.metrics.reviewsPending }}</span></button>
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--start" @click="emit('navigate', 'forms')"><UiIcon name="inbox" :size="14" /> Revisar mensajes <span class="ml-auto font-mono text-[10px] text-muted">{{ health.unavailable.messages ? '—' : health.metrics.messagesUnread }}</span></button>
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--start" @click="emit('navigate', 'siteSections')"><UiIcon name="layout-dashboard" :size="14" /> Textos de secciones</button>
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--start" @click="emit('navigate', 'siteSettings')"><UiIcon name="user" :size="14" /> Identidad y contacto</button>
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--start" @click="emit('navigate', 'technologies')"><UiIcon name="database" :size="14" /> Catálogo de tecnologías</button>
            <button type="button" class="admin-btn admin-btn--ghost admin-btn--start" @click="emit('navigate', 'almacenamiento')"><UiIcon name="hard-drive" :size="14" /> Almacenamiento</button>
          </div>
          <div class="mt-4 flex items-start gap-2 border-t border-line pt-3 text-[12px] leading-relaxed text-muted">
            <UiIcon name="shield-check" :size="14" class="mt-0.5 shrink-0 text-soft" />
            <p>Solo para la cuenta administradora.</p>
          </div>
        </AdminPanel>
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
