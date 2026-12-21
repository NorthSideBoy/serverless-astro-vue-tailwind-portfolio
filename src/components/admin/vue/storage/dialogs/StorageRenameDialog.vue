<script setup lang="ts">
import { nextTick, ref, useId, watch } from 'vue'
import AdminDialog from '../../ui/AdminDialog.vue'

const props = defineProps<{
  open: boolean
  sourcePath: string
  busy: boolean
  error: string
  extension: string
  notice: string
}>()
const name = defineModel<string>('name', { required: true })
const emit = defineEmits<{ close: []; submit: [] }>()
const input = ref<HTMLInputElement | null>(null)
const errorId = useId()

watch(() => props.error, (message) => {
  if (message) void nextTick(() => input.value?.focus())
})
</script>

<template>
  <AdminDialog
    :open="open"
    title="Renombrar archivo"
    size="md"
    :dismissible="!busy"
    @close="emit('close')"
  >
    <div class="space-y-3">
      <p v-if="error" :id="errorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ error }}</p>
      <p class="break-all font-mono text-[12px] text-muted">{{ sourcePath }}</p>
      <label class="block text-[12px] text-ink">
        Nuevo nombre
        <span class="mt-1 flex items-center">
          <input
            ref="input"
            v-model="name"
            class="admin-control min-w-0 flex-1 rounded-r-none font-mono text-[12px]"
            placeholder="mi-archivo"
            :disabled="busy"
            :aria-invalid="Boolean(error)"
            :aria-describedby="error ? errorId : undefined"
            autofocus
            @keydown.enter.prevent="emit('submit')"
          />
          <span class="border border-l-0 border-line bg-panel/30 px-2 py-2 font-mono text-[12px] text-muted">.{{ extension }}</span>
        </span>
      </label>
      <p class="border border-line bg-panel/15 px-3 py-2 text-[12px] leading-relaxed text-muted">{{ notice }}</p>
    </div>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="emit('close')">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy" @click="emit('submit')">
        {{ busy ? 'Renombrando…' : 'Renombrar' }}
      </button>
    </template>
  </AdminDialog>
</template>
