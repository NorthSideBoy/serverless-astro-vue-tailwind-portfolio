<script setup lang="ts">
import StorageBrowser from './StorageBrowser.vue'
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
      </header>

      <div class="mt-5 border border-line bg-panel/10 p-4">
        <StorageBrowser mode="manage" filter="all" root-prefix="" />
      </div>
    </div>
  </div>
</template>
