<script setup lang="ts">
import { nextTick, ref, useId, watch } from 'vue'
import { formatBytes } from '@/lib/admin/storage'
import AdminDialog from '../../ui/AdminDialog.vue'
import Spinner from '@/components/ui/vue/Spinner.vue'

const props = defineProps<{
  open: boolean
  description: string
  busy: boolean
  progress: string
  error: string
  accept: string
  hint: string
  files: File[]
  showBase: boolean
}>()
const base = defineModel<string>('base', { required: true })
const name = defineModel<string>('name', { required: true })
const folder = defineModel<string>('folder', { required: true })
const emit = defineEmits<{ close: []; submit: []; 'pick-files': [files: File[]] }>()

const fileInput = ref<HTMLInputElement | null>(null)
const nameInput = ref<HTMLInputElement | null>(null)
const errorId = useId()

watch(() => props.error, (message) => {
  if (!message) return
  void nextTick(() => {
    if (/nombre/i.test(message)) nameInput.value?.focus()
    else fileInput.value?.focus()
  })
})

function pickUpload(event: Event) {
  const input = event.target as HTMLInputElement
  const files = Array.from(input.files ?? [])
  input.value = ''
  emit('pick-files', files)
}
</script>

<template>
  <AdminDialog
    :open="open"
    title="Subir archivo"
    :description="description"
    size="md"
    :dismissible="!busy"
    @close="emit('close')"
  >
    <div class="space-y-3">
      <p v-if="error" :id="errorId" role="alert" class="border border-danger/35 bg-danger/[0.04] px-3 py-2 text-[12px] text-danger">{{ error }}</p>
      <label v-if="showBase" class="block text-[12px] text-ink">
        Carpeta
        <select v-model="base" class="admin-control mt-1 w-full text-[12px]" :disabled="busy">
          <option value="images/">Imágenes</option>
          <option value="files/">Documentos</option>
        </select>
      </label>
      <label class="block text-[12px] text-ink">
        Archivos <span class="text-muted">(puedes seleccionar varios)</span>
        <input
          ref="fileInput"
          type="file"
          multiple
          class="admin-control mt-1 w-full text-[12px]"
          :accept="accept"
          :disabled="busy"
          :aria-invalid="Boolean(error)"
          :aria-describedby="error ? errorId : undefined"
          autofocus
          @change="pickUpload"
        />
      </label>
      <div v-if="files.length" class="border border-line bg-panel/15 px-3 py-2 text-[12px] text-muted">
        <p v-if="files.length === 1">{{ files[0]!.name }} · {{ formatBytes(files[0]!.size) }}</p>
        <template v-else>
          <p class="text-ink">{{ files.length }} archivos seleccionados. Se subirán con nombres derivados de cada archivo.</p>
          <ul class="mt-1 space-y-0.5">
            <li v-for="file in files.slice(0, 4)" :key="file.name" class="truncate">{{ file.name }} · {{ formatBytes(file.size) }}</li>
            <li v-if="files.length > 4">y {{ files.length - 4 }} más…</li>
          </ul>
        </template>
      </div>
      <p v-else class="text-[12px] text-muted">{{ hint }}</p>
      <label v-if="files.length <= 1" class="block text-[12px] text-ink">
        Nombre sin extensión
        <input
          ref="nameInput"
          v-model="name"
          class="admin-control mt-1 w-full font-mono text-[12px]"
          placeholder="mi-archivo"
          :disabled="busy"
          :aria-invalid="Boolean(error)"
          :aria-describedby="error ? errorId : undefined"
        />
      </label>
      <label class="block text-[12px] text-ink">
        Subcarpeta <span class="text-muted">(opcional)</span>
        <input v-model="folder" class="admin-control mt-1 w-full font-mono text-[12px]" placeholder="marca/2026" :disabled="busy" />
      </label>
    </div>
    <template #footer>
      <button type="button" class="admin-btn admin-btn--quiet admin-btn--sm" :disabled="busy" @click="emit('close')">Cancelar</button>
      <button type="button" class="admin-btn admin-btn--primary admin-btn--sm" :disabled="busy || !files.length" @click="emit('submit')">
        <Spinner v-if="busy" size="xs" tone="on-primary" />
        {{ busy ? (progress || 'Subiendo…') : files.length > 1 ? 'Subir archivos' : 'Subir archivo' }}
      </button>
    </template>
  </AdminDialog>
</template>
