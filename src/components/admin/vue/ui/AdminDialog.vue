<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, useId, watch } from 'vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  open: boolean
  title: string
  description?: string
  size?: 'sm' | 'md' | 'lg'
  dismissible?: boolean
}>(), { description: '', size: 'md', dismissible: true })

const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement | null>(null)
const titleId = useId()
const descriptionId = useId()

const sizeClass = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl' } as const

function sync(open: boolean) {
  const element = dialog.value
  if (!element) return
  if (open && !element.open) element.showModal()
  if (!open && element.open) element.close()
}

function onCancel(event: Event) {
  if (!props.dismissible) {
    event.preventDefault()
    return
  }
  emit('close')
}

function onBackdrop(event: MouseEvent) {
  if (!props.dismissible) return
  if (event.target === dialog.value) emit('close')
}

watch(() => props.open, sync, { flush: 'post' })
onMounted(() => sync(props.open))
onBeforeUnmount(() => dialog.value?.close())
</script>

<template>
  <dialog
    ref="dialog"
    class="admin-dialog w-[calc(100vw-1.5rem)] border border-line-strong bg-section p-0 text-ink shadow-none"
    :class="sizeClass[size]"
    :aria-labelledby="titleId"
    :aria-describedby="description ? descriptionId : undefined"
    @cancel="onCancel"
    @close="emit('close')"
    @click="onBackdrop"
  >
    <div class="flex max-h-[calc(100dvh-2rem)] min-h-0 flex-col">
      <header class="flex shrink-0 items-start justify-between gap-4 border-b border-line px-4 py-3 sm:px-5 sm:py-4">
        <div class="min-w-0">
          <h2 :id="titleId" class="break-words font-display text-[17px] font-semibold tracking-[-0.015em] [overflow-wrap:anywhere]">{{ title }}</h2>
          <p v-if="description" :id="descriptionId" class="mt-1 max-w-[60ch] break-words text-[12.5px] leading-relaxed text-muted [overflow-wrap:anywhere]">{{ description }}</p>
        </div>
        <button v-if="dismissible" type="button" class="-mr-1 grid h-9 w-9 shrink-0 place-items-center text-muted transition hover:text-ink" aria-label="Cerrar" @click="emit('close')">
          <UiIcon name="x" :size="17" />
        </button>
      </header>
      <div class="admin-scroll min-h-0 flex-1 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4"><slot /></div>
      <footer v-if="$slots.footer" class="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-line px-4 py-2.5 sm:px-5 sm:py-3.5">
        <slot name="footer" />
      </footer>
    </div>
  </dialog>
</template>

<style scoped>
.admin-dialog::backdrop {
  background: rgb(0 0 0 / 0.62);
  backdrop-filter: blur(2px);
}

.admin-dialog {
  margin: auto;
}

.admin-dialog[open] {
  animation: admin-dialog-in 160ms cubic-bezier(0.16, 1, 0.3, 1);
}

@keyframes admin-dialog-in {
  from { opacity: 0; transform: translateY(6px); }
  to { opacity: 1; transform: none; }
}

@media (prefers-reduced-motion: reduce) {
  .admin-dialog[open] { animation: none; }
}

@media (max-width: 767px), (pointer: coarse) {
  .admin-dialog button[aria-label='Cerrar'] {
    width: 2.5rem;
    height: 2.5rem;
  }
}

@media (max-height: 34rem) {
  .admin-dialog[open] {
    margin-block: 1rem;
  }
}
</style>
