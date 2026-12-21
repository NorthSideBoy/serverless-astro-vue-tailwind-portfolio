<script setup lang="ts">
import { nextTick, ref, useId, watch } from 'vue'
import type { MediaAsset } from '@/lib/admin/mediaApi'
import { formatBytes, isImageAsset, mediaName } from '@/lib/admin/storage'
import AdminDialog from '../../ui/AdminDialog.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  open: boolean
  source: MediaAsset | null
  file: File | null
  preview: string
  busy: boolean
  error: string
  accept: string
  currentSrc: string
  notice: string
}>()
const emit = defineEmits<{ close: []; submit: []; 'pick-file': [file: File | null] }>()
const input = ref<HTMLInputElement | null>(null)
const errorId = useId()

watch(() => props.error, (message) => {
  if (message) void nextTick(() => input.value?.focus())
})

function pickReplace(event: Event) {
  const element = event.target as HTMLInputElement
  const file = element.files?.[0] ?? null
  element.value = ''
  emit('pick-file', file)
}
</script>

<template>
  <AdminDialog
    :open="open"
    title="Reemplazar archivo"
    description="Se crea una versión nueva."
    size="md"
    :dismissible="!busy"
    @close="emit('close')"
  >
    <div class="space-y-3">
      <p v-if="error" :id="errorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ error }}</p>
      <div v-if="source" class="grid gap-2 sm:grid-cols-2">
        <div class="border border-line bg-panel/15 p-2">
          <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Actual</p>
          <div class="mt-2 flex h-32 items-center justify-center bg-page/50 p-2">
            <img v-if="isImageAsset(source.path)" :src="currentSrc" :alt="`Vista previa actual de ${mediaName(source.path)}`" class="max-h-full max-w-full object-contain" />
            <UiIcon v-else name="file" :size="28" class="text-muted" />
          </div>
          <p class="mt-2 break-all font-mono text-[11px] text-muted">{{ mediaName(source.path) }}</p>
        </div>
        <div class="border border-line bg-panel/15 p-2">
          <p class="font-mono text-[11px] uppercase tracking-[0.1em] text-muted">Nueva</p>
          <div class="mt-2 flex h-32 items-center justify-center bg-page/50 p-2">
            <img v-if="preview" :src="preview" alt="Vista previa de la nueva versión" class="max-h-full max-w-full object-contain" />
            <UiIcon v-else-if="file" name="file" :size="28" class="text-muted" />
            <span v-else class="text-[12px] text-muted">Sin archivo</span>
          </div>
          <p v-if="file" class="mt-2 break-all font-mono text-[11px] text-muted">{{ file.name }} · {{ formatBytes(file.size) }}</p>
        </div>
      </div>
      <label class="block text-[12px] text-ink">
        Archivo nuevo
        <input
          ref="input"
          type="file"
          class="admin-control mt-1 w-full text-[12px]"
          :accept="accept"
          :disabled="busy"
          :aria-invalid="Boolean(error)"
          :aria-describedby="error ? errorId : undefined"
          autofocus
          @change="pickReplace"
        />
      </label>
      <p class="border border-line bg-panel/15 px-3 py-2 text-[12px] leading-relaxed text-muted">{{ notice }}</p>
    </div>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="emit('close')">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy || !file" @click="emit('submit')">
        {{ busy ? 'Reemplazando…' : 'Reemplazar archivo' }}
      </button>
    </template>
  </AdminDialog>
</template>
