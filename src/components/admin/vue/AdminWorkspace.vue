<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { GoogleSessionUser } from '@/lib/auth/google'
import { provideAdminStore } from '@/components/admin/lib/store'
import { isPublicationInProgress } from '@/components/admin/lib/publish'
import { provideMediaPending } from '@/components/admin/lib/mediaPending'
import { clearAllDrafts } from '@/components/admin/lib/draftStorage'
import {
  collectionConfigs,
  isCollectionModule,
  moduleLabels,
  type ModuleKey,
} from '@/components/admin/lib/collections'
import type { AdminRecord } from '@/lib/admin/validation'
import AdminNav from './AdminNav.vue'
import AdminTopbar from './AdminTopbar.vue'
import AdminDialog from './ui/AdminDialog.vue'
import AdminToastHost from './ui/AdminToastHost.vue'

const props = defineProps<{ user: GoogleSessionUser | null }>()
const emit = defineEmits<{ signOut: [] }>()

const AdminOverview = defineAsyncComponent(() => import('./AdminOverview.vue'))
const AdminCollectionView = defineAsyncComponent(() => import('./AdminCollectionView.vue'))
const AdminReviewQueue = defineAsyncComponent(() => import('./AdminReviewQueue.vue'))
const AdminMessages = defineAsyncComponent(() => import('./AdminMessages.vue'))
const AdminMetrics = defineAsyncComponent(() => import('./AdminMetrics.vue'))
const AdminStorage = defineAsyncComponent(() => import('./storage/AdminStorage.vue'))
const AdminCommandPalette = defineAsyncComponent(() => import('./AdminCommandPalette.vue'))

type RouteState = { module: ModuleKey; id: string | null; creating: boolean; groupId: string | null }

const store = provideAdminStore()
provideMediaPending()

const active = shallowRef<ModuleKey>('inicio')
const selectedId = shallowRef<string | null>(null)
const creating = shallowRef(false)
const groupId = shallowRef<string | null>(null)
const dirty = shallowRef(false)
const mobileMenu = ref(false)
const commandOpen = ref(false)
const clearDraftsOpen = ref(false)
const pendingRoute = shallowRef<RouteState | null>(null)
const pendingSignOut = ref(false)
const STATUS_REFRESH_INTERVAL_MS = 30_000
let lastStatusRefresh = 0
let publishPollTimer: number | undefined

const leaveOpen = computed(() => Boolean(pendingRoute.value) || pendingSignOut.value)
const moduleLabel = computed(() => moduleLabels[active.value])

function isModuleKey(value: string | null): value is ModuleKey {
  return Boolean(value) && value !== null && value in moduleLabels
}

function routeFromLocation(): RouteState {
  const params = new URLSearchParams(window.location.search)
  const rawModule = params.get('modulo')
  // Keep old Tráfico links working after the module became Métricas.
  const normalizedModule = rawModule === 'trafico' ? 'metricas' : rawModule
  const module: ModuleKey = isModuleKey(normalizedModule) ? normalizedModule : 'inicio'
  const canCreate = isCollectionModule(module) && collectionConfigs[module].canCreate
  const nextCreating = params.get('nuevo') === '1' && canCreate
  const id = params.get('id')
  return {
    module,
    id: nextCreating ? null : (id || null),
    creating: nextCreating,
    groupId: nextCreating && module === 'technologies' ? params.get('grupo') : null,
  }
}

function urlFor(route: RouteState): string {
  if (route.module === 'inicio') return '/admin/'
  const params = new URLSearchParams()
  params.set('modulo', route.module)
  if (route.creating) params.set('nuevo', '1')
  else if (route.id) params.set('id', route.id)
  if (route.creating && route.module === 'technologies' && route.groupId) params.set('grupo', route.groupId)
  return `/admin/?${params.toString()}`
}

function currentRoute(): RouteState {
  return { module: active.value, id: selectedId.value, creating: creating.value, groupId: groupId.value }
}

function applyRoute(route: RouteState) {
  active.value = route.module
  selectedId.value = isCollectionModule(route.module) || route.module === 'reviews' || route.module === 'forms' ? route.id : null
  creating.value = route.creating
  groupId.value = route.groupId
}

function routeKey(route: RouteState): string {
  return `${route.module}:${route.creating ? `new:${route.groupId ?? ''}` : route.id ?? ''}`
}

function wantsToLeave(route: RouteState): boolean {
  return dirty.value && routeKey(route) !== routeKey(currentRoute())
}

function guard(route: RouteState): boolean {
  if (!wantsToLeave(route)) return false
  pendingRoute.value = route
  return true
}

function navigate(module: ModuleKey, id: string | null = null, nextCreating = false, nextGroupId: string | null = null) {
  const route: RouteState = {
    module,
    id: nextCreating ? null : id,
    creating: nextCreating && isCollectionModule(module) && collectionConfigs[module].canCreate,
    groupId: nextCreating && module === 'technologies' ? nextGroupId : null,
  }
  mobileMenu.value = false
  commandOpen.value = false
  if (routeKey(route) === routeKey(currentRoute())) return
  if (guard(route)) return
  applyRoute(route)
  history.pushState(null, '', urlFor(route))
  window.scrollTo({ top: 0, behavior: 'auto' })
}

function selectRecord(id: string | null, options?: { replace?: boolean }) {
  if (!options?.replace) {
    navigate(active.value, id, false)
    return
  }
  const route: RouteState = { module: active.value, id, creating: false, groupId: null }
  if (routeKey(route) === routeKey(currentRoute())) return
  if (guard(route)) return
  applyRoute(route)
  history.replaceState(null, '', urlFor(route))
}

function beginCreate(collection?: string) {
  const target = collection && isCollectionModule(collection) && collectionConfigs[collection].canCreate
    ? collection
    : isCollectionModule(active.value) ? active.value : 'articles'
  navigate(target, null, true)
}

function onSaved(record: AdminRecord) {
  dirty.value = false
  creating.value = false
  groupId.value = null
  selectedId.value = record.id
  history.replaceState(null, '', urlFor(currentRoute()))
}

function onRemoved() {
  dirty.value = false
  creating.value = false
  groupId.value = null
  selectedId.value = null
  history.replaceState(null, '', urlFor(currentRoute()))
}

function onCancelled() {
  dirty.value = false
  creating.value = false
  groupId.value = null
  selectedId.value = null
  history.replaceState(null, '', urlFor(currentRoute()))
}

function backFromEditor() {
  navigate(active.value, null, false)
}

function requestSignOut() {
  mobileMenu.value = false
  commandOpen.value = false
  if (dirty.value) {
    pendingSignOut.value = true
    return
  }
  emit('signOut')
}

function requestClearDrafts() {
  mobileMenu.value = false
  commandOpen.value = false
  clearDraftsOpen.value = true
}

function clearDrafts() {
  const removed = clearAllDrafts()
  store.markDraftsCleared()
  clearDraftsOpen.value = false
  store.notify(removed ? `${removed} ${removed === 1 ? 'borrador local eliminado' : 'borradores locales eliminados'}.` : 'No había borradores locales.', 'info')
}

function discardAndLeave() {
  const route = pendingRoute.value
  const shouldSignOut = pendingSignOut.value
  pendingRoute.value = null
  pendingSignOut.value = false
  dirty.value = false
  if (route) {
    applyRoute(route)
    history.pushState(null, '', urlFor(route))
    window.scrollTo({ top: 0, behavior: 'auto' })
  }
  if (shouldSignOut) emit('signOut')
}

function cancelLeave() {
  pendingRoute.value = null
  pendingSignOut.value = false
}

function onPopState() {
  const target = routeFromLocation()
  if (routeKey(target) === routeKey(currentRoute())) return
  if (wantsToLeave(target)) {
    history.pushState(null, '', urlFor(currentRoute()))
    pendingRoute.value = target
    return
  }
  applyRoute(target)
}

function onKeydown(event: KeyboardEvent) {
  if (leaveOpen.value || mobileMenu.value || clearDraftsOpen.value) return
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    commandOpen.value = true
  }
}

function refreshPublishStatusOnFocus() {
  if (document.visibilityState !== 'visible') return
  const now = Date.now()
  if (now - lastStatusRefresh < STATUS_REFRESH_INTERVAL_MS) return
  lastStatusRefresh = now
  void store.loadPublishStatus(true)
}

function pollPublishStatus() {
  if (document.visibilityState !== 'visible') return
  if (!isPublicationInProgress(store.publishStatus.value)) return
  lastStatusRefresh = Date.now()
  void store.loadPublishStatus(true)
}

onMounted(() => {
  const route = routeFromLocation()
  applyRoute(route)
  if (new URLSearchParams(window.location.search).get('modulo') === 'trafico') {
    history.replaceState(null, '', urlFor(route))
  }
  void store.loadAll()
  lastStatusRefresh = Date.now()
  void store.loadPublishStatus()
  publishPollTimer = window.setInterval(pollPublishStatus, STATUS_REFRESH_INTERVAL_MS)
  window.addEventListener('popstate', onPopState)
  window.addEventListener('keydown', onKeydown)
  window.addEventListener('focus', refreshPublishStatusOnFocus)
  document.addEventListener('visibilitychange', refreshPublishStatusOnFocus)
})

onBeforeUnmount(() => {
  window.clearInterval(publishPollTimer)
  window.removeEventListener('popstate', onPopState)
  window.removeEventListener('keydown', onKeydown)
  window.removeEventListener('focus', refreshPublishStatusOnFocus)
  document.removeEventListener('visibilitychange', refreshPublishStatusOnFocus)
})
</script>

<template>
  <div class="admin-shell flex h-dvh overflow-hidden bg-page">
    <aside class="hidden w-[15.5rem] shrink-0 border-r border-line bg-section xl:flex 2xl:w-[17rem]" aria-label="Navegación del panel">
      <AdminNav :active="active" :user="props.user" @navigate="navigate" @sign-out="requestSignOut" @clear-drafts="requestClearDrafts" />
    </aside>

    <div class="flex min-w-0 flex-1 flex-col">
      <AdminTopbar :module-label="moduleLabel" @menu="mobileMenu = true" @command="commandOpen = true" />
      <main id="main" class="min-h-0 flex-1">
        <AdminOverview v-if="active === 'inicio'" class="admin-scroll h-full overflow-y-auto" @navigate="navigate" @create="beginCreate" />
        <AdminCollectionView
          v-else-if="isCollectionModule(active)"
          :collection="active"
          :selected-id="selectedId"
          :creating="creating"
          :stack-group-id="groupId"
          class="h-full"
          @select="selectRecord"
          @create="beginCreate(active)"
          @saved="onSaved"
          @removed="onRemoved"
          @cancelled="onCancelled"
          @dirty="dirty = $event"
          @back="backFromEditor"
          @navigate="navigate"
        />
        <AdminReviewQueue
          v-else-if="active === 'reviews'"
          :selected-id="selectedId"
          class="h-full"
          @select="selectRecord"
          @back="backFromEditor"
          @dirty="dirty = $event"
        />
        <AdminMessages
          v-else-if="active === 'forms'"
          :selected-id="selectedId"
          class="h-full"
          @select="selectRecord"
          @back="backFromEditor"
        />
        <AdminMetrics v-else-if="active === 'metricas'" class="h-full" />
        <AdminStorage v-else-if="active === 'almacenamiento'" class="h-full" @navigate="navigate" />
      </main>
    </div>
  </div>

  <AdminDialog v-if="mobileMenu" :open="mobileMenu" title="Módulos" size="sm" @close="mobileMenu = false">
    <div class="flex h-[calc(100dvh-11rem)] min-h-[16rem] flex-col">
      <AdminNav :active="active" :user="props.user" hide-brand @navigate="navigate" @sign-out="requestSignOut" @clear-drafts="requestClearDrafts" />
    </div>
  </AdminDialog>

  <AdminCommandPalette
    v-if="commandOpen"
    :open="commandOpen"
    :user-email="props.user?.email"
    @close="commandOpen = false"
    @navigate="navigate"
    @create="beginCreate"
    @sign-out="requestSignOut"
  />

  <AdminDialog
    :open="clearDraftsOpen"
    title="Borrar borradores locales"
    description="Solo afecta a este navegador."
    size="sm"
    @close="clearDraftsOpen = false"
  >
    <p class="text-[13px] leading-relaxed text-muted">No podrás recuperar los borradores eliminados. El historial de versiones de artículos se conserva.</p>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="clearDraftsOpen = false">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" @click="clearDrafts">Borrar borradores</button>
    </template>
  </AdminDialog>

  <AdminDialog
    :open="leaveOpen"
    title="Cambios sin guardar"
    size="sm"
    @close="cancelLeave"
  >
    <p class="text-[13px] leading-relaxed text-muted">
      {{ active === 'reviews' ? 'Si sales, perderás los cambios de la reseña.' : 'Podrás recuperar el último borrador local en este navegador.' }}
    </p>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="cancelLeave">Seguir editando</button>
      <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" @click="discardAndLeave">
        {{ pendingSignOut ? 'Cerrar sesión' : 'Salir sin guardar' }}
      </button>
    </template>
  </AdminDialog>

  <AdminToastHost />
</template>
