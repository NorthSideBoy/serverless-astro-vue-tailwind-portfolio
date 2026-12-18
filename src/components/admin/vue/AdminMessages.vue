<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { FwbAvatar } from 'flowbite-vue'
import { useAdminStore } from '@/components/admin/lib/store'
import { adminRecordHref } from '@/components/admin/lib/collections'
import { asRecord, asString, normalizeSearch } from '@/components/admin/lib/shared'
import { initialsFromName, normalizeGooglePhotoUrl } from '@/data/reviews'
import { formatDateTime, copyText } from '@/components/admin/lib/format'
import { describeAdminError } from '@/lib/admin/errors'
import AdminEmptyState from './ui/AdminEmptyState.vue'
import AdminLoading from './ui/AdminLoading.vue'
import AdminPanel from './ui/AdminPanel.vue'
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
const selectedIndex = computed(() => filtered.value.findIndex((row) => row.id === props.selectedId))
const previousId = computed(() => selectedIndex.value > 0 ? filtered.value[selectedIndex.value - 1]?.id ?? null : null)
const nextId = computed(() => selectedIndex.value >= 0 && selectedIndex.value < filtered.value.length - 1 ? filtered.value[selectedIndex.value + 1]?.id ?? null : null)
const unread = computed(() => store.messagesUnread.value)
const loading = computed(() => store.states.forms.status === 'loading' && !rows.value.length)
const showDetail = computed(() => Boolean(selected.value || (props.selectedId && loading.value)))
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

function openNextUnread() {
  filter.value = 'unread'
  const target = filtered.value[0] ?? rows.value.find((row) => !store.isMessageRead(row.id))
  if (target) open(target.id)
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

function senderPhoto(data: Record<string, unknown>): string {
  return normalizeGooglePhotoUrl(asString(data.photoUrl)) ?? ''
}

function senderInitials(data: Record<string, unknown>, max = 1): string {
  return initialsFromName(asString(data.name)).slice(0, max)
}
</script>

<template>
  <div class="flex min-h-0 flex-1">
    <h1 v-if="showDetail" class="sr-only lg:hidden">Mensajes</h1>
    <section class="flex min-h-0 w-full shrink-0 flex-col border-line bg-section lg:w-[20rem] lg:border-r xl:w-[22rem] 2xl:w-[24rem]" :class="showDetail ? 'hidden lg:flex' : 'flex'" aria-label="Mensajes recibidos">
      <header class="border-b border-line px-4 py-3">
        <h1 class="font-display text-[19px] font-semibold tracking-[-0.02em] text-ink">Mensajes</h1>
        <p v-if="store.messagesTruncated.value" class="mt-2 text-[12px] text-muted" role="status">Últimos 250 mensajes.</p>
        <div class="mt-3 flex flex-wrap items-center gap-1.5">
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'all' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'all'" @click="filter = 'all'">Todos {{ rows.length }}</button>
          <button type="button" class="admin-btn admin-btn--sm" :class="filter === 'unread' ? 'admin-btn--primary' : 'admin-btn--ghost'" :aria-pressed="filter === 'unread'" title="El estado de lectura se guarda en este navegador" aria-description="El estado de lectura se guarda en este navegador" @click="filter = 'unread'">Sin leer {{ unread }}</button>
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
        <AdminLoading v-if="loading" label="Cargando mensajes…" />
        <div v-else-if="loadError" class="p-4">
          <p class="text-[12px] text-danger" role="alert">{{ describeAdminError(new Error(loadError), 'No se pudieron cargar los mensajes.') }}</p>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm mt-2" @click="retry">Reintentar</button>
        </div>
        <ul v-else-if="filtered.length" class="divide-y divide-line">
          <li v-for="row in filtered" :key="row.id">
            <a :href="adminRecordHref('forms', row.id)" class="admin-row block w-full px-4 py-3 text-left" :data-active="selectedId === row.id ? 'true' : undefined" :aria-current="selectedId === row.id ? 'true' : undefined" @click="openMessage($event, row.id)">
              <span class="flex items-start gap-2.5">
                <span class="relative shrink-0">
                  <FwbAvatar
                    :img="senderPhoto(asRecord(row.data))"
                    :initials="senderInitials(asRecord(row.data))"
                    alt=""
                    rounded
                    size="sm"
                    class="admin-flowbite-avatar"
                  />
                  <span v-if="!store.isMessageRead(row.id)" class="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border border-section bg-soft" aria-hidden="true" />
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[13px] font-semibold text-ink">{{ asString(asRecord(row.data).subject) || 'Sin asunto' }}</span>
                  <span class="mt-0.5 block truncate text-[12px] text-muted">{{ asString(asRecord(row.data).name) }} · {{ formatDateTime(asRecord(row.data).createdAt) }} <span class="ml-1 border border-line px-1 py-0.5 font-mono text-[11px] uppercase tracking-[0.06em]">{{ asString(asRecord(row.data).locale) === 'en' ? 'EN' : 'ES' }}</span></span>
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

    <section ref="detailPane" class="admin-scroll min-w-0 flex-1 overflow-y-auto" :class="showDetail ? 'block' : 'hidden lg:block'" aria-label="Detalle del mensaje">
      <div v-if="selected" class="flex min-h-0 flex-col">
        <header class="border-b border-line bg-page/95 px-4 py-3 md:px-6">
          <div class="flex items-start justify-between gap-3">
            <div class="flex min-w-0 items-start gap-2">
              <button type="button" class="admin-icon-btn admin-desktop-hide mt-0.5" aria-label="Volver a la lista" @click="emit('back')"><UiIcon name="arrow-left" :size="16" /></button>
              <div class="min-w-0">
                <h2 data-message-title tabindex="-1" class="break-words font-display text-[20px] font-semibold text-ink">{{ asString(asRecord(selected.data).subject) || 'Sin asunto' }}</h2>
                <p class="mt-1 text-[12px] text-muted">{{ formatDateTime(asRecord(selected.data).createdAt) }} · {{ asString(asRecord(selected.data).locale) === 'en' ? 'Inglés' : 'Español' }}</p>
              </div>
            </div>
            <AdminStatusBadge :label="store.isMessageRead(selected.id) ? 'Leído' : 'Nuevo'" :tone="store.isMessageRead(selected.id) ? 'muted' : 'pending'" />
          </div>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button type="button" class="admin-icon-btn" :disabled="!previousId" aria-label="Mensaje anterior" title="Mensaje anterior" @click="previousId && open(previousId)"><UiIcon name="chevron-left" :size="15" /></button>
            <button type="button" class="admin-icon-btn" :disabled="!nextId" aria-label="Siguiente mensaje" title="Siguiente mensaje" @click="nextId && open(nextId)"><UiIcon name="chevron-right" :size="15" /></button>
            <button v-if="store.isMessageRead(selected.id)" type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="store.markMessageUnread(selected.id)"><UiIcon name="circle-dot" :size="12" /> Marcar como no leído</button>
            <button v-else type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="store.markMessageRead(selected.id)"><UiIcon name="check" :size="12" /> Marcar como leído</button>
            <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" @click="requestDelete"><UiIcon name="trash" :size="12" /> Eliminar mensaje</button>
          </div>
        </header>

        <div class="mx-auto w-full max-w-[78ch] px-4 py-2.5 sm:px-5 md:px-6 md:py-5">
          <AdminPanel flush>
            <template #heading>
              <div class="flex min-w-0 items-center gap-3">
                <FwbAvatar
                  :key="selected.id"
                  :img="senderPhoto(asRecord(selected.data))"
                  :initials="senderInitials(asRecord(selected.data), 2)"
                  alt=""
                  rounded
                  size="md"
                  class="admin-flowbite-avatar admin-flowbite-avatar--lg"
                />
                <div class="min-w-0">
                  <h3 class="break-words font-display text-[15px] font-semibold text-ink">
                    <span class="sr-only">Remitente: </span>{{ asString(asRecord(selected.data).name) }}
                  </h3>
                  <a :href="`mailto:${asString(asRecord(selected.data).email)}`" class="mt-1 block break-all text-[12.5px] text-soft underline decoration-soft/40 underline-offset-4">{{ asString(asRecord(selected.data).email) }}</a>
                </div>
              </div>
            </template>
            <template #actions>
              <a :href="`mailto:${asString(asRecord(selected.data).email)}?subject=Re: ${encodeURIComponent(asString(asRecord(selected.data).subject))}`" class="admin-btn admin-btn--ghost admin-btn--sm"><UiIcon name="mail" :size="13" /> Responder</a>
              <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="copyEmail"><UiIcon name="copy" :size="13" /> Copiar correo</button>
            </template>

            <section class="px-4 py-5">
              <h3 class="sr-only">Mensaje</h3>
              <p class="whitespace-pre-wrap break-words text-[16px] leading-[1.7] text-ink">{{ asString(asRecord(selected.data).message) }}</p>
            </section>

            <details class="border-t border-line px-4 py-1">
              <summary class="cursor-pointer py-2 text-[13px] text-muted">Detalles</summary>
              <dl class="mb-3 mt-2 grid grid-cols-1 gap-2 text-[12px] sm:grid-cols-2">
                <div><dt class="text-muted">Cuenta</dt><dd class="break-all font-mono text-[11px] text-ink">{{ asString(asRecord(selected.data).senderUid) || selected.id }}</dd></div>
                <div><dt class="text-muted">ID del mensaje</dt><dd class="break-all font-mono text-[11px] text-ink">{{ selected.id }}</dd></div>
              </dl>
            </details>
          </AdminPanel>
        </div>
      </div>
      <AdminLoading v-else-if="loading && selectedId" label="Cargando mensaje…" />
      <div v-else class="flex min-h-[calc(100dvh-3.25rem)] items-start justify-center p-4 md:p-8">
        <div class="w-full max-w-[42rem] border border-line bg-panel/10">
          <div class="border-b border-line px-5 py-4">
            <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-soft">Bandeja // Mensajes</p>
            <h2 class="mt-1.5 font-display text-[22px] font-semibold tracking-[-0.02em] text-ink">Elige un mensaje</h2>
            <p class="mt-1.5 max-w-[56ch] text-[13px] leading-relaxed text-muted">
              {{ rows.length
                ? `${rows.length} ${rows.length === 1 ? 'mensaje' : 'mensajes'} en la bandeja y ${unread} sin leer. Selecciona uno para leerlo y responder.`
                : 'Los mensajes del formulario de contacto aparecerán aquí.' }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2 px-5 py-4">
            <button v-if="unread" type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="openNextUnread">
              <UiIcon name="inbox" :size="13" /> Abrir el siguiente sin leer
            </button>
            <span v-if="unread" class="font-mono text-[11px] uppercase tracking-[0.06em] text-muted">El estado de lectura se guarda en este navegador</span>
          </div>
        </div>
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
      <p class="text-[13px] leading-relaxed text-muted">Se eliminarán el mensaje y los datos de contacto. Las copias anteriores pueden conservarlos.</p>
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
