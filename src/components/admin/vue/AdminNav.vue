<script setup lang="ts">
import { computed } from 'vue'
import { adminModuleHref, navGroups, type ModuleKey } from '@/components/admin/lib/collections'
import { useAdminStore } from '@/components/admin/lib/store'
import { usePreferences } from '@/composables/usePreferences'
import { toggleTheme } from '@/stores/theme'
import type { GoogleSessionUser } from '@/lib/auth/google'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  active: ModuleKey
  user: GoogleSessionUser | null
}>()

const emit = defineEmits<{
  navigate: [key: ModuleKey]
  signOut: []
  clearDrafts: []
}>()

const store = useAdminStore()
const { theme } = usePreferences()

const initials = computed(() => {
  const name = props.user?.displayName ?? ''
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || 'SL'
})

function onNavClick(event: MouseEvent, key: ModuleKey) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  emit('navigate', key)
}
</script>

<template>
  <div class="flex min-h-0 min-w-0 flex-1 flex-col">
    <div class="border-b border-line px-4 py-4">
      <a href="/" target="_blank" rel="noopener noreferrer" class="flex items-baseline gap-2" aria-label="Abrir el portfolio en una pestaña nueva">
        <span class="admin-seal text-[24px] leading-none text-ink">SL</span>
        <span class="font-mono text-[10px] uppercase tracking-[0.12em] text-muted">Archivo editorial</span>
      </a>
      <p class="mt-2 flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">
        <span class="h-1.5 w-1.5 border border-line-strong" aria-hidden="true" /> Publicación al reconstruir
      </p>
    </div>

    <nav class="admin-scroll min-h-0 min-w-0 flex-1 overflow-y-auto px-2 py-3" aria-label="Módulos del panel">
      <div v-for="group in navGroups" :key="group.title" class="mb-4">
        <p class="px-2 pb-1.5 font-mono text-[10px] uppercase tracking-[0.12em] text-muted">{{ group.title }}</p>
        <a
          v-for="entry in group.entries"
          :key="entry.key"
          :href="adminModuleHref(entry.key)"
          class="admin-nav-item w-full min-w-0 overflow-hidden"
          :aria-current="active === entry.key ? 'page' : undefined"
          @click="onNavClick($event, entry.key)"
        >
          <UiIcon :name="entry.icon" :size="15" class="shrink-0" />
          <span class="min-w-0 flex-1 truncate">{{ entry.label }}</span>
          <span v-if="entry.count && store.counts.value[entry.count]" class="min-w-5 shrink-0 place-items-center border border-line-strong px-1 py-0.5 font-mono text-[10px] text-soft grid">{{ store.counts.value[entry.count] }}</span>
        </a>
      </div>
    </nav>

    <div class="border-t border-line px-3 py-3">
      <div class="flex items-center gap-2.5">
        <span class="grid h-8 w-8 shrink-0 place-items-center border border-line-strong font-display text-[12px] font-bold text-soft">{{ initials }}</span>
        <span class="min-w-0 flex-1">
          <span class="block truncate text-[12px] font-semibold text-ink">{{ user?.displayName || 'Sesión administrativa' }}</span>
          <span class="block truncate text-[10px] text-muted">{{ user?.email }}</span>
        </span>
      </div>
      <div class="mt-2.5 flex flex-wrap items-center gap-1.5">
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="toggleTheme">
          <UiIcon :name="theme === 'dark' ? 'sun' : 'moon'" :size="13" /> {{ theme === 'dark' ? 'Tema claro' : 'Tema oscuro' }}
        </button>
        <a href="/" target="_blank" rel="noopener noreferrer" class="admin-btn admin-btn--quiet admin-btn--sm"><UiIcon name="external-link" :size="13" /> Ver sitio</a>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="emit('clearDrafts')"><UiIcon name="database" :size="13" /> Borrar borradores</button>
        <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="emit('signOut')"><UiIcon name="log-out" :size="13" /> Salir</button>
      </div>
    </div>
  </div>
</template>
