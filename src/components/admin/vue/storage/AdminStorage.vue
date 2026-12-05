<script setup lang="ts">
import { ref } from 'vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import StorageBrowser from './StorageBrowser.vue'
import TrashBrowser from './TrashBrowser.vue'

const storageRevision = ref(0)
const trashRevision = ref(0)
const trashCount = ref(0)

function onTrashed() {
  trashRevision.value += 1
}

function onRestored() {
  storageRevision.value += 1
}

function onTrashCount(count: number) {
  trashCount.value = count
}
</script>

<template>
  <div class="admin-scroll h-full overflow-y-auto">
    <div class="mx-auto w-full max-w-[92rem] px-4 py-5 md:px-6 md:py-6">
      <header class="border-b border-line pb-4">
        <p class="mono-label text-muted">Sistema</p>
        <h1 class="mt-2 font-display text-[26px] font-bold tracking-[-0.03em] text-ink md:text-[32px]">Almacenamiento</h1>
        <p class="mt-2 max-w-[70ch] text-[13px] leading-relaxed text-muted">
          Imágenes y documentos del portfolio. Los cambios se publican al desplegar.
        </p>
        <div class="mt-3 flex flex-wrap items-center gap-2">
          <a href="#media-trash" class="admin-btn admin-btn--ghost admin-btn--sm">
            <UiIcon name="trash" :size="12" /> Papelera
            <span
              v-if="trashCount"
              class="ml-0.5 inline-flex min-w-5 items-center justify-center border border-line bg-panel/30 px-1 font-mono text-[10px] text-ink"
            >{{ trashCount }}</span>
          </a>
        </div>
      </header>

      <div class="mt-5 border border-line bg-panel/10 p-4">
        <StorageBrowser
          mode="manage"
          filter="all"
          root-prefix=""
          :refresh-token="storageRevision"
          @trashed="onTrashed"
        />
      </div>

      <TrashBrowser
        id="media-trash"
        :refresh-token="trashRevision"
        @restored="onRestored"
        @count="onTrashCount"
      />
    </div>
  </div>
</template>
