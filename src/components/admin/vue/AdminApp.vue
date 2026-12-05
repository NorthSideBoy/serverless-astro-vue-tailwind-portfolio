<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useGoogleSession } from '@/composables/useGoogleSession'
import { hasAdminAccess } from '@/lib/admin/repository'
import { describeAdminError } from '@/lib/admin/errors'
import { provideAdminStore } from '@/components/admin/lib/store'
import { provideMediaPending } from '@/components/admin/lib/mediaPending'
import {
  collectionConfigs,
  isCollectionModule,
  moduleLabels,
  type ModuleKey,
} from '@/components/admin/lib/collections'
import type { AdminRecord } from '@/lib/admin/validation'
import AdminAccessGate from './AdminAccessGate.vue'
import AdminNav from './AdminNav.vue'
import AdminTopbar from './AdminTopbar.vue'
import AdminOverview from './AdminOverview.vue'
import AdminCollectionView from './AdminCollectionView.vue'
import AdminReviewQueue from './AdminReviewQueue.vue'
import AdminMessages from './AdminMessages.vue'
import AdminStorage from './storage/AdminStorage.vue'
import AdminCommandPalette from './AdminCommandPalette.vue'
import AdminDialog from './ui/AdminDialog.vue'
import AdminToastHost from './ui/AdminToastHost.vue'

type RouteState = { module: ModuleKey; id: string | null; creating: boolean }

const store = provideAdminStore()
provideMediaPending()
const { status, user, busy: authBusy, signIn, signOut, retry } = useGoogleSession()

const access = shallowRef<'checking' | 'ready' | 'denied' | 'error'>('checking')
const accessError = shallowRef('')
let accessRun = 0

const active = shallowRef<ModuleKey>('inicio')
const selectedId = shallowRef<string | null>(null)
const creating = shallowRef(false)
const dirty = shallowRef(false)
const mobileMenu = ref(false)
const commandOpen = ref(false)
const pendingRoute = shallowRef<RouteState | null>(null)
const pendingSignOut = ref(false)

const workspaceReady = computed(() => status.value === 'ready' && access.value === 'ready')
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

async function checkAccess(force = false) {
  const run = ++accessRun
  access.value = 'checking'
  accessError.value = ''
  try {
    const admin = await hasAdminAccess(force)
    if (run !== accessRun) return
    if (!admin) {
      access.value = 'denied'
      store.reset()
      return
    }
    access.value = 'ready'
    await store.loadAll()
  } catch (cause) {
    if (run !== accessRun) return
    access.value = 'error'
    accessError.value = describeAdminError(cause, 'No se pudo verificar el acceso.')
  }
}

watch(() => user.value?.uid, (uid) => {
  if (!uid) {
    accessRun++
    access.value = 'checking'
    accessError.value = ''
    dirty.value = false
    pendingRoute.value = null
    pendingSignOut.value = false
    store.reset()
    return
  }
  void checkAccess()
}, { immediate: true })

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

async function requestSignOut() {
  mobileMenu.value = false
  commandOpen.value = false
  if (dirty.value) {
    pendingSignOut.value = true
    return
  }
  await signOut()
}

async function discardAndLeave() {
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
  if (shouldSignOut) await signOut()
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
  if (!workspaceReady.value || leaveOpen.value || mobileMenu.value) return
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault()
    commandOpen.value = true
  }
}

onMounted(() => {
  applyRoute(routeFromLocation())
  window.addEventListener('popstate', onPopState)
  window.addEventListener('keydown', onKeydown)
})

onBeforeUnmount(() => {
  window.removeEventListener('popstate', onPopState)
  window.removeEventListener('keydown', onKeydown)
})
</script>

<template>
  <AdminAccessGate
    v-if="!workspaceReady"
    :status="status"
    :access="access"
    :access-error="accessError"
    :user="user"
    :busy="authBusy"
    @sign-in="signIn"
    @sign-out="requestSignOut"
    @retry-access="checkAccess(true)"
    @retry-session="retry"
  />

  <div v-else class="flex h-dvh overflow-hidden bg-page">
    <aside class="hidden w-[15.5rem] shrink-0 border-r border-line bg-section xl:flex 2xl:w-[17rem]" aria-label="Navegación del panel">
      <AdminNav :active="active" :user="user" @navigate="navigate" @sign-out="requestSignOut" />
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

  <AdminDialog v-if="workspaceReady" :open="mobileMenu" title="Módulos" size="sm" @close="mobileMenu = false">
    <div class="flex h-[60dvh] flex-col">
      <AdminNav :active="active" :user="user" @navigate="navigate" @sign-out="requestSignOut" />
    </div>
  </AdminDialog>

  <AdminCommandPalette
    v-if="workspaceReady"
    :open="commandOpen"
    :user-email="user?.email"
    @close="commandOpen = false"
    @navigate="navigate"
    @create="beginCreate"
    @sign-out="requestSignOut"
  />

  <AdminDialog
    v-if="workspaceReady"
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
