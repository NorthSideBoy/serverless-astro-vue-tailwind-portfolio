<script setup lang="ts">
import { useAdminStore } from '@/components/admin/lib/store'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const store = useAdminStore()
</script>

<template>
  <div class="pointer-events-none fixed inset-x-4 bottom-4 z-50 flex flex-col items-end gap-2 sm:inset-x-auto sm:right-6 sm:bottom-6" aria-live="polite" aria-atomic="false">
    <div
      v-for="toast in store.toasts.value"
      :key="toast.id"
      class="pointer-events-auto flex w-full max-w-sm items-start gap-3 border px-4 py-3 shadow-[0_18px_50px_var(--c-toast-shadow)]"
      :class="{
        'border-status/45 bg-section text-ink': toast.tone === 'success',
        'border-danger/45 bg-section text-ink': toast.tone === 'error',
        'border-line-strong bg-section text-ink': toast.tone === 'info',
      }"
      :role="toast.tone === 'error' ? 'alert' : 'status'"
    >
      <UiIcon
        :name="toast.tone === 'error' ? 'circle-exclamation-point' : toast.tone === 'success' ? 'circle-check' : 'clock'"
        :size="17"
        class="mt-0.5 shrink-0"
        :class="toast.tone === 'error' ? 'text-danger' : toast.tone === 'success' ? 'text-status' : 'text-soft'"
      />
      <p class="min-w-0 flex-1 text-[13px] leading-relaxed">{{ toast.message }}</p>
      <button type="button" class="grid h-6 w-6 shrink-0 place-items-center text-muted transition hover:text-ink" aria-label="Descartar aviso" @click="store.dismissToast(toast.id)">
        <UiIcon name="x" :size="13" />
      </button>
    </div>
  </div>
</template>
