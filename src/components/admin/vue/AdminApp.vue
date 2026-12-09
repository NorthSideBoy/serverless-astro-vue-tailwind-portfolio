<script setup lang="ts">
import { computed, defineAsyncComponent, defineComponent, h, shallowRef, watch } from 'vue'
import { useGoogleSession } from '@/composables/useGoogleSession'
import { hasAdminAccess } from '@/lib/admin/access'
import { describeAdminError } from '@/lib/admin/errors'
import AdminAccessGate from './AdminAccessGate.vue'
import AdminLoading from './ui/AdminLoading.vue'

const AdminWorkspace = defineAsyncComponent({
  loader: () => import('./AdminWorkspace.vue'),
  loadingComponent: defineComponent({
    setup: () => () => h(AdminLoading, { label: 'Cargando el panel…', class: 'min-h-dvh' }),
  }),
  errorComponent: defineComponent({
    setup: () => () => h('p', { class: 'grid min-h-dvh place-items-center bg-page px-6 text-center text-[13px] text-danger', role: 'alert' }, 'No se pudo cargar el panel. Recarga la página.'),
  }),
  delay: 0,
  timeout: 15_000,
})

const { status, user, busy: authBusy, signIn, signOut, retry } = useGoogleSession()

const access = shallowRef<'checking' | 'ready' | 'denied' | 'error'>('checking')
const accessError = shallowRef('')
let accessRun = 0

const workspaceReady = computed(() => status.value === 'ready' && access.value === 'ready')

async function checkAccess(force = false) {
  const run = ++accessRun
  access.value = 'checking'
  accessError.value = ''
  try {
    const admin = await hasAdminAccess(force)
    if (run !== accessRun) return
    if (!admin) {
      access.value = 'denied'
      return
    }
    access.value = 'ready'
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
    return
  }
  void checkAccess()
}, { immediate: true })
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
    @sign-out="signOut"
    @retry-access="checkAccess(true)"
    @retry-session="retry"
  />

  <AdminWorkspace v-else :user="user" @sign-out="signOut" />
</template>
