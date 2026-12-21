<script setup lang="ts">
import type { ArticleHistoryEntry } from '@/components/admin/lib/articleHistory'
import { formatDate, formatRelative } from '@/components/admin/lib/format'
import AdminDialog from '../ui/AdminDialog.vue'

const props = defineProps<{
  open: boolean
  entries: ArticleHistoryEntry[]
}>()
const emit = defineEmits<{ close: []; restore: [entry: ArticleHistoryEntry] }>()
</script>

<template>
  <AdminDialog :open="open" title="Historial de versiones" description="Versiones guardadas desde este navegador." size="md" @close="emit('close')">
    <div v-if="entries.length" class="space-y-2" data-article-history>
      <article v-for="entry in entries" :key="entry.id" class="border border-line bg-panel/10 p-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="truncate text-[13px] font-semibold text-ink">{{ entry.title }}</p>
            <p class="mt-0.5 font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
              {{ formatDate(entry.savedAt) }} · {{ formatRelative(entry.savedAt) }} · {{ entry.status === 'published' ? 'Publicado' : 'Borrador' }}
            </p>
          </div>
          <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" @click="emit('restore', entry)">Restaurar en el editor</button>
        </div>
      </article>
    </div>
    <p v-else class="text-[13px] leading-relaxed text-muted">Aún no hay versiones guardadas en este navegador. Cada guardado del artículo conserva una instantánea local.</p>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" @click="emit('close')">Cerrar</button>
    </template>
  </AdminDialog>
</template>
