<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { adminRecordHref } from '@/components/admin/lib/collections'
import { asRecord, asString, normalizeSearch } from '@/components/admin/lib/shared'
import { formatDateTime, copyText } from '@/components/admin/lib/format'
import { describeAdminError } from '@/lib/admin/errors'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminSkeleton from './ui/AdminSkeleton.vue'
import AdminStatusBadge from './ui/AdminStatusBadge.vue'
import AdminDialog from './ui/AdminDialog.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{ selectedId: string | null }>()
const emit = defineEmits<{ select: [id: string | null]; back: [] }>()
const store = useAdminStore()
const search = ref('')
const detailPane = ref<HTMLElement | null>(null)
const filter = ref<'all' | 'unread'>('all')
const deleteOpen = ref(false)
const deleteBusy = ref(false)
const deleteError = ref('')

const rows = computed(() => {
  const list = [...store.records.forms]
  list.sort((a, b) => {
    const time = (value: unknown) => {
      if (value && typeof value === 'object' && 'toDate' in value) return (value as { toDate: () => Date }).toDate().getTime()
      const date = new Date(String(value))
      return Number.isNaN(date.getTime()) ? 0 : date.getTime()
    }
    return time(asRecord(b.data).createdAt) - time(asRecord(a.data).createdAt)
  })
  return list
})

const filtered = computed(() => {
  const query = normalizeSearch(search.value.trim())
  return rows.value.filter((row) => {
    if (filter.value === 'unread' && store.isMessageRead(row.id)) return false
    if (!query) return true
    const data = asRecord(row.data)
    return [data.subject, data.name, data.email, data.message].some((value) => normalizeSearch(asString(value)).includes(query))
  })
})

const selected = computed(() => rows.value.find((row) => row.id === props.selectedId) ?? null)
const unread = computed(() => store.messagesUnread.value)
const loading = computed(() => store.states.forms.status === 'loading' && !rows.value.length)
const loadError = computed(() => store.states.forms.error)

watch(selected, (row) => {
  void nextTick(() => { if (detailPane.value) detailPane.value.scrollTop = 0 })
  if (!row) return
  store.markMessageRead(row.id)
  if (typeof window === 'undefined' || !window.matchMedia('(max-width: 1023px)').matches) return
  void nextTick(() => document.querySelector<HTMLElement>('[data-message-title]')?.focus())
}, { immediate: true })

function open(id: string) {
  store.markMessageRead(id)
  emit('select', id)
}

function openMessage(event: MouseEvent, id: string) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  open(id)
}

function requestDelete() {
  if (!selected.value) return
  deleteError.value = ''
  deleteOpen.value = true
}

async function confirmDelete() {
  const row = selected.value
  if (!row || deleteBusy.value) return
  deleteBusy.value = true
  deleteError.value = ''
  try {
    await store.removePrivate('forms', row.id, row.data)
    store.markMessageUnread(row.id)
    deleteOpen.value = false
    store.notify('Mensaje eliminado.', 'success')
    emit('select', null)
  } catch (cause) {
    deleteError.value = describeAdminError(cause, 'No se pudo eliminar el mensaje.')
  } finally {
    deleteBusy.value = false
  }
}

async function copyEmail() {
  if (!selected.value) return
  try {
    await copyText(asString(asRecord(selected.value.data).email))
    store.notify('Correo copiado.', 'info')
  } catch {
    store.notify('No se pudo copiar el correo.', 'error')
  }
}

function retry() {
  void store.loadCollection('forms', true)
}
</script>

<template>
  <div class="flex min-h-0 flex-1">
    <section class="flex min-h-0 w-full shrink-0 flex-col border-line bg-section lg:w-[20rem] lg:border-r xl:w-[22rem] 2xl:w-[24rem]" :class="selected ? 'hidden lg:flex' : 'flex'" aria-label="Mensajes recibidos">
      <header class="border-b border-line px-4 py-3.5">
        <p class="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.12em] text-muted"><UiIcon name="inbox" :size="13" class="text-soft" /> Bandeja privada</p>
        <h2 class="mt-1 font-display text-[19px] font-semibold tracking-[-0.02em] text-ink">Mensajes</h2>
        <p class="mt-1 text-[12px] leading-relaxed text-muted">El estado de lectura se guarda en este navegador.</p>
        <p v-if="store.messagesTruncated.value" class="mt-2 border border-line bg-panel/20 px-2 py-1.5 text-[12px] leading-relaxed text-muted" role="status">Se muestran los 250 mensajes más recientes. Elimina los antiguos que ya no necesites para mantener la bandeja rápida.</p>
        <div class="mt-3 flex items-center gap-1.5">
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'all' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'all'" @click="filter = 'all'">Todos {{ rows.length }}</button>
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'unread' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'unread'" @click="filter = 'unread'">Sin leer {{ unread }}</button>
          <span class="flex-1" />
          <button v-if="unread" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="store.markAllMessagesRead()">Marcar todo leído</button>
        </div>
        <p class="sr-only" role="status">{{ filtered.length }} {{ filtered.length === 1 ? 'mensaje visible' : 'mensajes visibles' }}.</p>
        <label class="relative mt-3 block">
          <span class="sr-only">Buscar mensajes</span>
          <UiIcon name="search" :size="14" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input v-model="search" type="search" class="admin-control admin-control--search w-full text-[12.5px]" placeholder="Asunto, nombre o correo" />
        </label>
      </header>

      <div class="admin-scroll min-h-0 flex-1 overflow-y-auto">
        <div v-if="loading" class="p-3">
          <p class="sr-only" role="status">Cargando mensajes…</p>
          <AdminSkeleton :rows="6" compact />
        </div>
        <div v-else-if="loadError" class="p-4">
          <p class="text-[12px] text-danger" role="alert">{{ describeAdminError(new Error(loadError), 'No se pudieron cargar los mensajes.') }}</p>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm mt-2" @click="retry">Reintentar</button>
        </div>
        <ul v-else-if="filtered.length" class="divide-y divide-line">
          <li v-for="row in filtered" :key="row.id">
            <a :href="adminRecordHref('forms', row.id)" class="admin-row block w-full px-3.5 py-3 text-left" :data-active="selectedId === row.id ? 'true' : undefined" :aria-current="selectedId === row.id ? 'true' : undefined" @click="openMessage($event, row.id)">
              <span class="flex items-start gap-2">
                <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full" :class="store.isMessageRead(row.id) ? 'bg-line-strong' : 'bg-soft'" aria-hidden="true" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[13px] font-semibold text-ink">{{ asString(asRecord(row.data).subject) || 'Sin asunto' }}</span>
                  <span class="mt-0.5 block truncate text-[12px] text-muted">{{ asString(asRecord(row.data).name) }} · {{ formatDateTime(asRecord(row.data).createdAt) }} <span class="ml-1 border border-line px-1 py-0.5 font-mono text-[10px] uppercase tracking-[0.06em]">{{ asString(asRecord(row.data).locale) === 'en' ? 'EN' : 'ES' }}</span></span>
                </span>
              </span>
            </a>
          </li>
        </ul>
        <div v-else class="p-3">
          <AdminEmptyState icon="inbox" :title="filter === 'unread' ? 'No hay mensajes sin leer' : 'No hay mensajes'" description="Los mensajes del formulario de contacto aparecerán aquí." compact />
        </div>
      </div>
    </section>

    <section ref="detailPane" class="admin-scroll min-w-0 flex-1 overflow-y-auto" :class="selected ? 'block' : 'hidden lg:block'" aria-label="Detalle del mensaje">
      <div v-if="selected" class="flex min-h-0 flex-col">
        <header class="sticky top-0 z-10 border-b border-line bg-page/95 px-4 py-3 backdrop-blur md:px-6">
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 items-start gap-2">
              <button type="button" class="admin-icon-btn admin-desktop-hide mt-0.5" aria-label="Volver a la lista" @click="emit('back')"><UiIcon name="arrow-left" :size="16" /></button>
              <div class="min-w-0">
                <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Mensaje / {{ asString(asRecord(selected.data).locale) === 'en' ? 'Inglés' : 'Español' }}</p>
                <h2 data-message-title tabindex="-1" class="mt-1 truncate font-display text-[20px] font-semibold tracking-[-0.02em] text-ink outline-none">{{ asString(asRecord(selected.data).subject) || 'Sin asunto' }}</h2>
                <p class="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ formatDateTime(asRecord(selected.data).createdAt) }}</p>
              </div>
            </div>
            <AdminStatusBadge :label="store.isMessageRead(selected.id) ? 'Leído' : 'Nuevo'" :tone="store.isMessageRead(selected.id) ? 'muted' : 'pending'" />
          </div>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button v-if="store.isMessageRead(selected.id)" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="store.markMessageUnread(selected.id)"><UiIcon name="circle-dot" :size="12" /> Marcar como no leído</button>
            <button v-else type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="store.markMessageRead(selected.id)"><UiIcon name="check" :size="12" /> Marcar como leído</button>
            <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" @click="requestDelete"><UiIcon name="trash" :size="12" /> Eliminar mensaje</button>
          </div>
        </header>

        <div class="mx-auto w-full max-w-[64rem] px-4 py-4 md:px-6">
          <div class="grid gap-3">
            <section class="border border-line bg-panel/10 p-4">
              <div class="flex flex-wrap items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="admin-section-label">Remitente</p>
                  <p class="mt-1 text-[14px] font-semibold text-ink">{{ asString(asRecord(selected.data).name) }}</p>
                  <a :href="`mailto:${asString(asRecord(selected.data).email)}`" class="mt-1 block break-all text-[12.5px] text-soft underline decoration-soft/40 underline-offset-4">{{ asString(asRecord(selected.data).email) }}</a>
                </div>
                <div class="flex flex-wrap gap-1.5">
                  <a :href="`mailto:${asString(asRecord(selected.data).email)}?subject=Re: ${encodeURIComponent(asString(asRecord(selected.data).subject))}`" class="admin-btn admin-btn--ghost admin-btn--sm"><UiIcon name="mail" :size="13" /> Responder</a>
                  <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="copyEmail"><UiIcon name="copy" :size="13" /> Copiar correo</button>
                </div>
              </div>
            </section>

            <section class="border border-line bg-panel/10 p-4">
              <p class="admin-section-label">Mensaje</p>
              <p class="mt-2 whitespace-pre-wrap text-[14px] leading-[1.75] text-ink">{{ asString(asRecord(selected.data).message) }}</p>
            </section>

            <section class="border border-line bg-panel/10 p-4">
              <p class="admin-section-label">Detalles</p>
              <dl class="mt-2 grid grid-cols-1 gap-2 text-[12px] sm:grid-cols-2">
                <div><dt class="text-muted">Cuenta</dt><dd class="break-all font-mono text-[10.5px] text-ink">{{ asString(asRecord(selected.data).senderUid) || selected.id }}</dd></div>
                <div><dt class="text-muted">Idioma</dt><dd class="text-ink">{{ asString(asRecord(selected.data).locale) === 'en' ? 'Inglés' : 'Español' }}</dd></div>
                <div><dt class="text-muted">Recibido</dt><dd class="text-ink">{{ formatDateTime(asRecord(selected.data).createdAt) }}</dd></div>
                <div><dt class="text-muted">ID del mensaje</dt><dd class="break-all font-mono text-[10.5px] text-ink">{{ selected.id }}</dd></div>
              </dl>
            </section>
          </div>
        </div>
      </div>
      <div v-else class="flex min-h-[calc(100dvh-3.6rem)] items-center justify-center p-6">
        <AdminEmptyState icon="inbox" title="Selecciona un mensaje" description="Abre un mensaje para leerlo y responder por correo." />
      </div>
    </section>

    <AdminDialog
      :open="deleteOpen"
      title="Eliminar mensaje"
      :description="selected ? asString(asRecord(selected.data).subject) : ''"
      size="sm"
      :dismissible="!deleteBusy"
      @close="deleteOpen = false"
    >
      <p class="text-[13px] leading-relaxed text-muted">Se eliminará el mensaje y sus datos de contacto de Firestore. Las copias de seguridad anteriores pueden conservarlo.</p>
      <p v-if="deleteError" class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger" role="alert">{{ deleteError }}</p>
      <template #footer>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="deleteBusy" @click="deleteOpen = false">Cancelar</button>
        <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" :disabled="deleteBusy" @click="confirmDelete">
          <UiIcon name="trash" :size="13" /> {{ deleteBusy ? 'Eliminando…' : 'Eliminar definitivamente' }}
        </button>
      </template>
    </AdminDialog>
  </div>
</template>
