<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { IconName } from '@/components/ui/icon-names'
import type { CollectionName } from '@/data/schemas/registry'
import { collectionConfigs, navGroups, navPrimaryEntries, recordSummary, type ModuleKey } from '@/components/admin/lib/collections'
import { normalizeSearch } from '@/components/admin/lib/shared'
import { useAdminStore } from '@/components/admin/lib/store'
import { usePreferences } from '@/composables/usePreferences'
import { toggleTheme } from '@/stores/theme'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{ open: boolean; userEmail?: string }>()
const emit = defineEmits<{
  close: []
  navigate: [module: ModuleKey, id?: string | null]
  create: [collection: 'articles' | 'projects']
  signOut: []
}>()

const store = useAdminStore()
const { theme } = usePreferences()
const dialog = ref<HTMLDialogElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const query = ref('')
const selectedIndex = ref(0)

type CommandItem = {
  id: string
  label: string
  detail: string
  icon: IconName
  run: () => void
}

const searchableCollections: CollectionName[] = [
  'articles', 'projects', 'experience', 'education', 'certifications',
  'technologies', 'stackGroups', 'siteSections', 'siteSettings',
]

const items = computed<CommandItem[]>(() => {
  const needle = normalizeSearch(query.value.trim())
  const result: CommandItem[] = []
  const matches = (value: string) => !needle || normalizeSearch(value).includes(needle)

  for (const entry of navPrimaryEntries) {
    if (!matches(entry.label)) continue
    result.push({
      id: `module-${entry.key}`,
      label: entry.label,
      detail: entry.key === 'inicio' ? 'Ir al tablero' : 'Ir a métricas',
      icon: entry.icon,
      run: () => emit('navigate', entry.key),
    })
  }

  for (const group of navGroups) {
    for (const entry of group.entries) {
      if (!matches(entry.label)) continue
      result.push({
        id: `module-${entry.key}`,
        label: entry.label,
        detail: `Ir a ${group.title.toLowerCase()}`,
        icon: entry.icon,
        run: () => emit('navigate', entry.key),
      })
    }
  }

  if (matches('nuevo artículo nuevo articulo')) {
    result.push({
      id: 'create-article',
      label: 'Nuevo artículo',
      detail: 'Crear un artículo en blanco',
      icon: 'plus',
      run: () => emit('create', 'articles'),
    })
  }
  if (matches('nuevo proyecto')) {
    result.push({
      id: 'create-project',
      label: 'Nuevo proyecto',
      detail: 'Crear una ficha de proyecto',
      icon: 'plus',
      run: () => emit('create', 'projects'),
    })
  }

  if (needle) {
    for (const collection of searchableCollections) {
      for (const row of store.records[collection]) {
        const summary = recordSummary(collection, row)
        if (!summary.search.includes(needle)) continue
        result.push({
          id: `record-${collection}-${row.id}`,
          label: summary.label,
          detail: `${collectionConfigs[collection].singular} · ${summary.secondary || summary.status.label}`,
          icon: collectionConfigs[collection].icon,
          run: () => emit('navigate', collection, row.id),
        })
        if (result.length > 60) break
      }
    }
  }

  if (matches('actualizar recargar datos')) {
    result.push({ id: 'refresh', label: 'Actualizar datos', detail: 'Recargar los datos del panel', icon: 'refresh-cw', run: () => void store.loadAll(true) })
  }
  if (matches('tema claro oscuro')) {
    result.push({ id: 'theme', label: theme.value === 'dark' ? 'Cambiar a tema claro' : 'Cambiar a tema oscuro', detail: 'Apariencia del panel', icon: theme.value === 'dark' ? 'sun' : 'moon', run: toggleTheme })
  }
  if (matches('cerrar sesión salir')) {
    result.push({ id: 'signout', label: 'Cerrar sesión', detail: props.userEmail ?? 'Cuenta administrativa', icon: 'log-out', run: () => emit('signOut') })
  }

  return result.slice(0, 30)
})

watch(items, () => {
  selectedIndex.value = 0
  void nextTick(() => document.getElementById('admin-command-list')?.scrollTo({ top: 0 }))
})

const activeId = computed(() => items.value.length
  ? `admin-command-option-${items.value[selectedIndex.value]?.id ?? ''}`
  : undefined)

watch(selectedIndex, () => {
  void nextTick(() => {
    const id = activeId.value
    if (id) document.getElementById(id)?.scrollIntoView({ block: 'nearest' })
  })
})

function sync(open: boolean) {
  const element = dialog.value
  if (!element) return
  if (open && !element.open) {
    query.value = ''
    selectedIndex.value = 0
    element.showModal()
    void nextTick(() => input.value?.focus())
  }
  if (!open && element.open) element.close()
}

function onKeydown(event: KeyboardEvent) {
  if (!items.value.length) return
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    selectedIndex.value = Math.min(selectedIndex.value + 1, items.value.length - 1)
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    selectedIndex.value = Math.max(selectedIndex.value - 1, 0)
  } else if (event.key === 'Home') {
    event.preventDefault()
    selectedIndex.value = 0
  } else if (event.key === 'End') {
    event.preventDefault()
    selectedIndex.value = items.value.length - 1
  } else if (event.key === 'Enter') {
    event.preventDefault()
    items.value[selectedIndex.value]?.run()
    emit('close')
  }
}

watch(() => props.open, sync, { flush: 'post' })
onMounted(() => sync(props.open))
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog ref="dialog" class="command-dialog w-[calc(100vw-2rem)] max-w-xl border border-line-strong bg-section p-0 text-ink" aria-label="Buscar en el panel" @cancel="emit('close')" @close="emit('close')" @click.self="emit('close')">
    <div class="border-b border-line p-2">
      <label class="relative block">
        <span class="sr-only">Buscar módulos, registros o acciones</span>
        <UiIcon name="search" :size="16" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
        <input ref="input" v-model="query" class="admin-control admin-control--search w-full border-transparent bg-transparent text-[14px] focus:border-soft" placeholder="Buscar módulos, registros o acciones…" role="combobox" aria-expanded="true" aria-autocomplete="list" aria-controls="admin-command-list" :aria-activedescendant="activeId" @keydown="onKeydown" />
      </label>
    </div>
    <div id="admin-command-list" class="admin-scroll max-h-[60dvh] overflow-y-auto p-1.5" role="listbox" aria-label="Resultados de búsqueda">
      <div
        v-for="(item, index) in items"
        :id="`admin-command-option-${item.id}`"
        :key="item.id"
        role="option"
        :aria-selected="index === selectedIndex"
        class="flex w-full cursor-pointer items-center gap-2.5 px-2.5 py-2 text-left text-[12.5px] transition"
        :class="index === selectedIndex ? 'bg-panel text-ink' : 'text-muted hover:bg-panel/50 hover:text-ink'"
        @mouseenter="selectedIndex = index"
        @click="item.run(); emit('close')"
      >
        <UiIcon :name="item.icon" :size="15" class="shrink-0" :class="index === selectedIndex ? 'text-soft' : 'text-muted'" />
        <span class="min-w-0 flex-1">
          <span class="block truncate">{{ item.label }}</span>
          <span class="mt-0.5 block truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted">{{ item.detail }}</span>
        </span>
        <UiIcon v-if="index === selectedIndex" name="arrow-right" :size="12" class="shrink-0 text-soft" />
      </div>
      <p v-if="!items.length" class="p-6 text-center text-[12.5px] text-muted" role="status">Sin resultados para «{{ query }}».</p>
    </div>
    <footer class="flex flex-wrap items-center gap-3 border-t border-line px-3 py-2 font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
      <span><span class="admin-kbd">↑↓</span> mover</span>
      <span><span class="admin-kbd">Enter</span> abrir</span>
      <span><span class="admin-kbd">Esc</span> cerrar</span>
    </footer>
  </dialog>
</template>

<style scoped>
.command-dialog::backdrop {
  background: var(--c-backdrop);
  backdrop-filter: blur(2px);
}

.command-dialog[open] {
  margin: 12dvh auto auto;
  animation: command-in 150ms cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes command-in {
  from { opacity: 0; transform: translateY(-5px); }
  to { opacity: 1; transform: none; }
}

@media (prefers-reduced-motion: reduce) {
  .command-dialog[open] { animation: none; }
}
</style>
