<script setup lang="ts">
import { computed, defineAsyncComponent, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import type { GoogleSessionUser } from '@/lib/auth/google'
import { provideAdminStore } from '@/components/admin/lib/store'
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
const AdminStorage = defineAsyncComponent(() => import('./storage/AdminStorage.vue'))
const AdminCommandPalette = defineAsyncComponent(() => import('./AdminCommandPalette.vue'))

type RouteState = { module: ModuleKey; id: string | null; creating: boolean }

const store = provideAdminStore()
provideMediaPending()

const active = shallowRef<ModuleKey>('inicio')
const selectedId = shallowRef<string | null>(null)
const creating = shallowRef(false)
const dirty = shallowRef(false)
const mobileMenu = ref(false)
const commandOpen = ref(false)
const clearDraftsOpen = ref(false)
const pendingRoute = shallowRef<RouteState | null>(null)
const pendingSignOut = ref(false)

const leaveOpen = computed(() => Boolean(pendingRoute.value) || pendingSignOut.value)
const moduleLabel = computed(() => moduleLabels[active.value])

function isModuleKey(value: string | null): value is ModuleKey {
  return Boolean(value) && value !== null && value in moduleLabels
}

function routeFromLocation(): RouteState {
  const params = new URLSearchParams(window.location.search)
  const rawModule = params.get('modulo')
  const module: ModuleKey = isModuleKey(rawModule) ? rawModule : 'inicio'
  const canCreate = isCollectionModule(module) && collectionConfigs[module].canCreate
  const nextCreating = params.get('nuevo') === '1' && canCreate
  const id = params.get('id')
  return {
    module,
    id: nextCreating ? null : (id || null),
    creating: nextCreating,
  }
}

function urlFor(route: RouteState): string {
  if (route.module === 'inicio') return '/admin/'
  const params = new URLSearchParams()
  params.set('modulo', route.module)
  if (route.creating) params.set('nuevo', '1')
  else if (route.id) params.set('id', route.id)
  return `/admin/?${params.toString()}`
}

function currentRoute(): RouteState {
  return { module: active.value, id: selectedId.value, creating: creating.value }
}

function applyRoute(route: RouteState) {
  active.value = route.module
  selectedId.value = isCollectionModule(route.module) || route.module === 'reviews' || route.module === 'forms' ? route.id : null
  creating.value = route.creating
}

function routeKey(route: RouteState): string {
  return `${route.module}:${route.creating ? 'new' : route.id ?? ''}`
}

function wantsToLeave(route: RouteState): boolean {
  return dirty.value && routeKey(route) !== routeKey(currentRoute())
}

function guard(route: RouteState): boolean {
  if (!wantsToLeave(route)) return false
  pendingRoute.value = route
  return true
}

function navigate(module: ModuleKey, id: string | null = null, nextCreating = false) {
  const route: RouteState = {
    module,
    id: nextCreating ? null : id,
    creating: nextCreating && isCollectionModule(module) && collectionConfigs[module].canCreate,
  }
  mobileMenu.value = false
  commandOpen.value = false
  if (routeKey(route) === routeKey(currentRoute())) return
  if (guard(route)) return
  applyRoute(route)
  history.pushState(null, '', urlFor(route))
  window.scrollTo({ top: 0, behavior: 'auto' })
}

function selectRecord(id: string | null) {
  navigate(active.value, id, false)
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
  selectedId.value = record.id
  history.replaceState(null, '', urlFor(currentRoute()))
}

function onRemoved() {
  dirty.value = false
  creating.value = false
  selectedId.value = null
  history.replaceState(null, '', urlFor(currentRoute()))
}

function onCancelled() {
  dirty.value = false
  creating.value = false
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

onMounted(() => {
  applyRoute(routeFromLocation())
  void store.loadAll()
  window.addEventListener('popstate', onPopState)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('popstate', onPopState)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <div class="flex h-dvh overflow-hidden bg-page">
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
          class="h-full"
          @select="selectRecord"
          @create="beginCreate(active)"
          @saved="onSaved"
          @removed="onRemoved"
          @cancelled="onCancelled"
          @dirty="dirty = $event"
          @back="backFromEditor"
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
        <AdminStorage v-else-if="active === 'almacenamiento'" class="h-full" />
      </main>
    </div>
  </div>

  <AdminDialog v-if="mobileMenu" :open="mobileMenu" title="Módulos" size="sm" @close="mobileMenu = false">
    <div class="flex h-[60dvh] flex-col">
      <AdminNav :active="active" :user="props.user" @navigate="navigate" @sign-out="requestSignOut" @clear-drafts="requestClearDrafts" />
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
    <p class="text-[13px] leading-relaxed text-muted">Se eliminarán los borradores locales de este navegador. Los registros ya guardados en Firestore no cambian.</p>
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
      Si sales, se perderán los cambios sin guardar.<template v-if="active !== 'reviews'"> Al volver podrás recuperar el último borrador.</template>
    </p>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="cancelLeave">Seguir editando</button>
      <button type="button" class="admin-btn admin-btn--danger admin-btn--sm" @click="discardAndLeave">
        {{ pendingSignOut ? 'Descartar y salir' : 'Descartar cambios' }}
      </button>
    </template>
  </AdminDialog>

  <AdminToastHost />
</template>
