<script setup lang="ts">
import { usePreferences } from '@/composables/usePreferences'
import { toggleTheme } from '@/stores/theme'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

defineProps<{ moduleLabel: string }>()
const emit = defineEmits<{ menu: []; command: [] }>()
const { theme } = usePreferences()
</script>

<template>
  <header class="sticky top-0 z-20 flex h-[3.6rem] items-center gap-2 border-b border-line bg-page/95 px-3 backdrop-blur md:px-4">
    <button type="button" class="admin-icon-btn admin-sidebar-toggle" aria-label="Abrir módulos" @click="emit('menu')"><UiIcon name="menu" :size="18" /></button>
    <nav class="flex min-w-0 items-center gap-2" aria-label="Ruta">
      <span class="hidden font-mono text-[11px] uppercase tracking-[0.12em] text-muted sm:inline">Archivo</span>
      <span class="hidden text-line-strong sm:inline" aria-hidden="true">/</span>
      <span class="truncate font-display text-[13px] font-semibold tracking-[-0.01em] text-ink" aria-current="page">{{ moduleLabel }}</span>
    </nav>
    <span class="flex-1" />
    <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" aria-keyshortcuts="Control+k Meta+k" @click="emit('command')">
      <UiIcon name="search" :size="14" />
      <span class="sr-only sm:not-sr-only">Buscar</span>
      <span class="admin-kbd admin-mobile-hide ml-1">Ctrl K</span>
    </button>
    <button type="button" class="admin-icon-btn" :aria-label="theme === 'dark' ? 'Usar tema claro' : 'Usar tema oscuro'" @click="toggleTheme">
      <UiIcon :name="theme === 'dark' ? 'sun' : 'moon'" :size="16" />
    </button>
    <a href="/" target="_blank" rel="noopener noreferrer" class="admin-icon-btn" aria-label="Abrir el portfolio en una pestaña nueva"><UiIcon name="external-link" :size="15" /></a>
  </header>
</template>
