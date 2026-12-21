<script setup lang="ts">
import { ref } from 'vue'
import type { ModuleKey } from '@/components/admin/lib/collections'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import StorageBrowser from './StorageBrowser.vue'
import TrashBrowser from './TrashBrowser.vue'

const emit = defineEmits<{ navigate: [module: ModuleKey, id: string | null] }>()
const storageRevision = ref(0)
const trashRevision = ref(0)
const trashCount = ref(0)
const trashPartial = ref(false)

function onTrashed() {
  trashRevision.value += 1
}

function onRestored() {
  storageRevision.value += 1
}

function onTrashCount(count: number, partial: boolean) {
  trashCount.value = count
  trashPartial.value = partial
}
</script>

<template>
  <div class="admin-scroll h-full overflow-y-auto">
    <div class="mx-auto w-full max-w-[92rem] px-4 py-4 md:px-6 md:py-6">
      <header class="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <h1 class="font-display text-[22px] font-bold tracking-[-0.03em] text-ink md:text-[28px]">Almacenamiento</h1>
        <a href="#media-trash" class="admin-btn admin-btn--ghost admin-btn--sm">
          <UiIcon name="trash" :size="12" /> Papelera
          <span
            v-if="trashCount"
            class="ml-0.5 inline-flex min-w-5 items-center justify-center border border-line bg-panel/30 px-1 font-mono text-[11px] text-ink"
          >{{ trashCount }}{{ trashPartial ? '+' : '' }}</span>
        </a>
      </header>

      <div class="mt-4 md:mt-5">
        <StorageBrowser
          mode="manage"
          filter="all"
          root-prefix=""
          :refresh-token="storageRevision"
          @trashed="onTrashed"
          @navigate="(module, id) => emit('navigate', module, id)"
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
