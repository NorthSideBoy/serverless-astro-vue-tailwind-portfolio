<script setup lang="ts">
import { useAdminStore } from '@/components/admin/lib/store'
import { copyWithNotice } from '@/components/admin/lib/clipboard'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  entries: { locale: 'es' | 'en'; path: string }[]
  label?: string
}>(), {
  label: 'URL pública',
})

const store = useAdminStore()

async function copy(path: string) {
  if (!path) return
  await copyWithNotice(`${window.location.origin}${path}`, store.notify, {
    success: 'URL pública copiada.',
    error: 'No se pudo copiar la URL.',
  })
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-2 border border-line bg-panel/15 px-3 py-2 text-[12px] text-muted" data-public-url-bar>
    <UiIcon name="link" :size="13" class="shrink-0 text-soft" />
    <span class="font-mono text-[11px] uppercase tracking-[0.06em]">{{ label }}</span>
    <span v-for="entry in entries" :key="entry.locale" class="break-all font-mono text-[12px] text-ink" data-public-url>
      <span class="mr-1 text-[11px] uppercase text-muted">{{ entry.locale.toUpperCase() }}</span>{{ entry.path }}
    </span>
    <button v-if="entries[0]" type="button" class="admin-btn admin-btn--quiet admin-btn--sm ml-auto" @click="copy(entries[0].path)">
      <UiIcon name="copy" :size="12" /> Copiar URL
    </button>
  </div>
</template>
