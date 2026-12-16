<script setup lang="ts">
import { computed } from 'vue'
import type { GoogleSessionStatus } from '@/composables/useGoogleSession'
import type { GoogleSessionUser } from '@/lib/auth/google'
import { usePreferences } from '@/composables/usePreferences'
import { toggleTheme } from '@/stores/theme'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'
import PlateFrame from '@/components/ui/vue/PlateFrame.vue'

const props = defineProps<{
  status: GoogleSessionStatus
  access: 'checking' | 'ready' | 'denied' | 'error'
  accessError: string
  user: GoogleSessionUser | null
  busy: boolean
}>()

const emit = defineEmits<{
  signIn: []
  signOut: []
  retryAccess: []
  retrySession: []
}>()

const { theme } = usePreferences()

const loading = computed(() => props.status === 'loading' || (props.status === 'ready' && props.access === 'checking'))
const denied = computed(() => props.status === 'ready' && props.access === 'denied')
const errored = computed(() => props.status === 'error' || props.access === 'error')
</script>

<template>
  <div class="min-h-dvh bg-page">
    <header class="mx-auto flex max-w-6xl items-center justify-between gap-3 border-b border-line px-4 py-4 md:px-8">
      <a href="/" class="flex items-baseline gap-2" aria-label="Volver al portfolio">
        <span class="admin-seal text-[24px] leading-none text-ink">SL</span>
        <span class="font-mono text-[11px] uppercase tracking-[0.12em] text-muted">Archivo editorial</span>
      </a>
      <div class="flex items-center gap-2">
        <span class="hidden font-mono text-[11px] uppercase tracking-[0.1em] text-muted sm:inline">Área privada</span>
        <button type="button" class="admin-icon-btn" :aria-label="theme === 'dark' ? 'Usar tema claro' : 'Usar tema oscuro'" @click="toggleTheme">
          <UiIcon :name="theme === 'dark' ? 'sun' : 'moon'" :size="16" />
        </button>
      </div>
    </header>

    <main id="main" class="admin-login relative isolate mx-auto grid min-h-[calc(100dvh-4.5rem)] max-w-6xl content-center items-center gap-8 overflow-hidden px-4 py-10 md:grid-cols-[1.1fr_0.9fr] md:gap-10 md:px-8">
      <div class="admin-login-field dot-field dot-field--mark" aria-hidden="true" />
      <div class="relative max-w-[36rem]">
        <p class="font-mono text-[11px] uppercase tracking-[0.14em] text-soft">Administración</p>
        <h1 class="mt-3 font-display text-[38px] font-bold leading-[1.02] tracking-[-0.04em] text-ink md:text-[52px]">Archivo editorial</h1>
        <p class="mt-4 max-w-[52ch] text-[14px] leading-[1.75] text-muted">
          Artículos, proyectos, capítulos de inicio, reseñas y mensajes del portfolio.
        </p>
      </div>

      <section aria-labelledby="access-title" class="relative">
        <PlateFrame tone="section">
          <div class="p-5 md:p-7">
            <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Acceso privado // Google</p>
            <h2 id="access-title" class="mt-2 font-display text-[20px] font-semibold tracking-[-0.02em] text-ink">Acceso con Google</h2>

            <div v-if="loading" class="mt-4 flex items-center gap-3 border border-line bg-panel/20 px-3 py-3 text-[12.5px] text-muted" role="status">
              <Spinner size="sm" /> Comprobando la sesión…
            </div>

            <template v-else-if="denied">
              <p class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12.5px] leading-relaxed text-danger" role="alert">
                Esta cuenta no tiene acceso.
              </p>
              <p v-if="user" class="mt-2 text-[12px] text-muted">Sesión actual: <span class="text-ink">{{ user.email }}</span></p>
              <div class="mt-4 flex flex-wrap gap-2">
                <button type="button" class="admin-btn admin-btn--primary" @click="emit('retryAccess')"><UiIcon name="refresh-cw" :size="14" /> Comprobar de nuevo</button>
                <button type="button" class="admin-btn admin-btn--ghost" @click="emit('signOut')">Cambiar de cuenta</button>
              </div>
            </template>

            <template v-else-if="errored">
              <p class="mt-3 border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12.5px] leading-relaxed text-danger" role="alert">
                {{ accessError || 'No se pudo comprobar el acceso.' }}
              </p>
              <div class="mt-4 flex flex-wrap gap-2">
                <button type="button" class="admin-btn admin-btn--primary" @click="status === 'error' ? emit('retrySession') : emit('retryAccess')"><UiIcon name="refresh-cw" :size="14" /> Reintentar</button>
                <button v-if="user" type="button" class="admin-btn admin-btn--ghost" @click="emit('signOut')">Cambiar de cuenta</button>
              </div>
            </template>

            <template v-else>
              <p class="mt-2 text-[12.5px] leading-relaxed text-muted">Solo la cuenta administradora puede entrar.</p>
              <button type="button" class="admin-btn admin-btn--primary mt-5 w-full" :disabled="busy" @click="emit('signIn')">
                <Spinner v-if="busy" size="sm" tone="on-primary" /><UiIcon v-else name="google" :size="16" /> {{ busy ? 'Conectando…' : 'Continuar con Google' }}
              </button>
              <p v-if="user" class="mt-2 text-[12px] text-muted">Sesión actual: <span class="text-ink">{{ user.email }}</span></p>
            </template>

            <div class="mt-6 border-t border-line pt-3">
              <a href="/" class="inline-flex min-h-9 items-center gap-2 text-[12px] text-muted transition hover:text-soft"><UiIcon name="arrow-left" :size="13" /> Volver al portfolio</a>
            </div>
          </div>
        </PlateFrame>
      </section>
    </main>
  </div>
</template>

<style scoped>
.admin-login-field {
  position: absolute;
  inset: 0;
  z-index: -1;
  pointer-events: none;
}
</style>
