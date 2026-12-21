<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import { formatDateTime } from '@/components/admin/lib/format'
import {
  discardTrash,
  listTrash,
  restoreMedia,
  type TrashAsset,
} from '@/lib/admin/mediaApi'
import { formatBytes } from '@/lib/admin/storage'
import AdminDialog from '../ui/AdminDialog.vue'
import AdminLoading from '../ui/AdminLoading.vue'
import AdminPanel from '../ui/AdminPanel.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'

const props = withDefaults(defineProps<{ refreshToken?: number }>(), { refreshToken: 0 })
const emit = defineEmits<{ restored: [path: string]; count: [count: number, partial: boolean] }>()

const items = ref<TrashAsset[]>([])
const cursor = ref<string | null>(null)
const busy = ref(false)
const loaded = ref(false)
const error = ref('')
const status = ref('')
const restoring = ref('')
const discardOpen = ref(false)
const discardSource = ref<TrashAsset | null>(null)
const discardBusy = ref(false)
const discardError = ref('')
const discardErrorId = useId()
const refreshPending = ref(false)
let refreshTimer: ReturnType<typeof setTimeout> | undefined
let mounted = true

async function load(more = false) {
  if (busy.value) {
    if (!more) refreshPending.value = true
    return
  }
  busy.value = true
  error.value = ''
  try {
    const page = await listTrash(more ? cursor.value ?? undefined : undefined)
    if (!mounted) return
    items.value = more ? [...items.value, ...page.items] : page.items
    cursor.value = page.cursor
    loaded.value = true
    emit('count', items.value.length, Boolean(cursor.value))
  } catch (cause) {
    if (mounted) error.value = cause instanceof Error ? cause.message : 'No se pudo abrir la papelera.'
  } finally {
    busy.value = false
    if (mounted && refreshPending.value) {
      refreshPending.value = false
      void load()
    }
  }
}

async function restore(item: TrashAsset) {
  if (restoring.value || discardBusy.value) return
  restoring.value = item.trashKey
  error.value = ''
  status.value = ''
  try {
    const restored = await restoreMedia(item.trashKey)
    items.value = items.value.filter((entry) => entry.trashKey !== item.trashKey)
    emit('count', items.value.length, Boolean(cursor.value))
    emit('restored', restored)
    status.value = `Restaurado en ${restored}.`
  } catch (cause) {
    error.value = cause instanceof Error ? cause.message : 'No se pudo restaurar el archivo.'
  } finally {
    restoring.value = ''
  }
}

function startDiscard(item: TrashAsset) {
  if (restoring.value || discardBusy.value) return
  discardSource.value = item
  discardError.value = ''
  discardOpen.value = true
}

function closeDiscard() {
  if (discardBusy.value) return
  discardOpen.value = false
  discardSource.value = null
  discardError.value = ''
}

async function submitDiscard() {
  const source = discardSource.value
  if (!source || discardBusy.value) return
  discardBusy.value = true
  discardError.value = ''
  status.value = ''
  try {
    await discardTrash(source.trashKey)
    items.value = items.value.filter((entry) => entry.trashKey !== source.trashKey)
    emit('count', items.value.length, Boolean(cursor.value))
    status.value = `Descartado definitivamente: ${source.path}.`
    discardOpen.value = false
    discardSource.value = null
  } catch (cause) {
    discardError.value = cause instanceof Error ? cause.message : 'No se pudo descartar el archivo.'
  } finally {
    discardBusy.value = false
  }
}

function scheduleRefresh() {
  if (document.visibilityState !== 'visible') return
  if (refreshTimer) clearTimeout(refreshTimer)
  refreshTimer = setTimeout(() => {
    refreshTimer = undefined
    void load()
  }, 150)
}

watch(() => props.refreshToken, () => { void load() })

onMounted(() => {
  void load()
  window.addEventListener('focus', scheduleRefresh)
  document.addEventListener('visibilitychange', scheduleRefresh)
})

onBeforeUnmount(() => {
  mounted = false
  window.removeEventListener('focus', scheduleRefresh)
  document.removeEventListener('visibilitychange', scheduleRefresh)
  if (refreshTimer) clearTimeout(refreshTimer)
})
</script>

<template>
  <AdminPanel class="mt-5 scroll-mt-4" title="Papelera" description="Los archivos se eliminan a los 30 días." flush>
    <template #actions>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="load()">
        <Spinner v-if="busy" size="xs" /><UiIcon v-else name="refresh-cw" :size="12" /> {{ busy ? 'Cargando…' : 'Actualizar' }}
      </button>
    </template>

    <p v-if="error" role="alert" class="m-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ error }}</p>
    <p v-if="status" role="status" class="m-3 border border-soft/40 bg-soft/[0.05] px-3 py-2 text-[12px] text-ink">{{ status }}</p>
    <AdminLoading v-if="busy && !items.length" label="Cargando papelera…" />
    <p v-else-if="loaded && !items.length" class="p-4 text-[12px] text-muted">
      La papelera está vacía.
    </p>

    <ul v-if="items.length" class="divide-y divide-line">
      <li v-for="item in items" :key="item.trashKey" class="flex flex-wrap items-center gap-3 px-4 py-3">
        <div class="min-w-0 flex-1">
          <p class="break-all font-mono text-[12px] text-ink">{{ item.path }}</p>
          <p class="mt-1 text-[12px] text-muted">{{ formatBytes(item.size) }} · {{ formatDateTime(item.uploaded) }}</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button
            type="button"
            class="admin-btn admin-btn--ghost admin-btn--sm"
            :disabled="Boolean(restoring) || discardBusy || discardOpen"
            @click="restore(item)"
          >
            <UiIcon name="rotate-ccw" :size="12" /> {{ restoring === item.trashKey ? 'Restaurando…' : 'Restaurar' }}
          </button>
          <button
            type="button"
            class="admin-btn admin-btn--danger admin-btn--sm"
            :disabled="Boolean(restoring) || discardBusy || discardOpen"
            @click="startDiscard(item)"
          >
            <UiIcon name="trash" :size="12" /> Descartar
          </button>
        </div>
      </li>
    </ul>

    <div v-if="cursor" class="flex justify-center border-t border-line p-3">
      <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="busy" @click="load(true)">
        <Spinner v-if="busy" size="xs" />
        {{ busy ? 'Cargando…' : 'Cargar más' }}
      </button>
    </div>

    <AdminDialog
      :open="discardOpen"
      title="Descartar definitivamente"
      description="Elimina el archivo de R2 de forma permanente."
      size="sm"
      :dismissible="!discardBusy"
      @close="closeDiscard"
    >
      <div class="space-y-3">
        <p v-if="discardError" :id="discardErrorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ discardError }}</p>
        <p class="break-all font-mono text-[12px] text-ink">{{ discardSource?.path }}</p>
        <p class="text-[12px] leading-relaxed text-muted">
          Se eliminará ahora. No se puede deshacer.
        </p>
      </div>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="discardBusy" @click="closeDiscard">Cancelar</button>
        <button
          type="button"
          class="admin-btn admin-btn--danger admin-btn--sm"
          :disabled="discardBusy"
          :aria-describedby="discardError ? discardErrorId : undefined"
          @click="submitDiscard"
        >
          {{ discardBusy ? 'Descartando…' : 'Descartar definitivamente' }}
        </button>
      </template>
    </AdminDialog>
  </AdminPanel>
</template>
