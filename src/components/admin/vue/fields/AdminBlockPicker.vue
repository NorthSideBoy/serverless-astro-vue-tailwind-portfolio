<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import type { ArticleBlockType } from '@/data/schemas/article'
import { blockGroups, blockMeta, blockTypes } from '@/components/admin/lib/blocks'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = withDefaults(defineProps<{
  title?: string
  disabled?: ArticleBlockType[]
  types?: readonly ArticleBlockType[]
}>(), {
  title: 'Selecciona el tipo de bloque',
  disabled: () => [],
  types: () => blockTypes,
})
const emit = defineEmits<{ pick: [type: ArticleBlockType]; close: [] }>()

const root = ref<HTMLElement | null>(null)
const searchInput = ref<HTMLInputElement | null>(null)
const query = ref('')
const activeType = ref<ArticleBlockType | null>(null)

function normalize(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
}

const groups = computed(() => {
  const needle = normalize(query.value.trim())
  return blockGroups
    .map((group) => ({
      ...group,
      types: group.types.filter((type) => {
        if (!props.types.includes(type)) return false
        if (!needle) return true
        const meta = blockMeta[type]
        return normalize(`${meta.label} ${meta.hint} ${group.title} ${type}`).includes(needle)
      }),
    }))
    .filter((group) => group.types.length)
})

const searchPlaceholder = computed(() => props.types.length === blockTypes.length
  ? 'Buscar bloque: cita, código, imagen…'
  : 'Buscar entre los bloques disponibles…')
const filteredTypes = computed(() => groups.value.flatMap((group) => group.types))
const enabledTypes = computed(() => filteredTypes.value.filter((type) => !props.disabled.includes(type)))

watch(enabledTypes, (types) => {
  if (!activeType.value || !types.includes(activeType.value)) activeType.value = types[0] ?? null
}, { immediate: true })

function optionButtons(): HTMLButtonElement[] {
  return Array.from(root.value?.querySelectorAll<HTMLButtonElement>('[data-block-option]:not(:disabled)') ?? [])
}

function focusOption(type: ArticleBlockType) {
  activeType.value = type
  void nextTick(() => {
    optionButtons().find((button) => button.dataset.blockType === type)?.focus()
  })
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    emit('close')
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  const buttons = optionButtons()
  if (!buttons.length) return
  event.preventDefault()
  const currentIndex = buttons.findIndex((button) => button === document.activeElement)
  let nextIndex = currentIndex
  if (event.key === 'ArrowDown') nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % buttons.length
  if (event.key === 'ArrowUp') nextIndex = currentIndex <= 0 ? buttons.length - 1 : currentIndex - 1
  if (event.key === 'Home') nextIndex = 0
  if (event.key === 'End') nextIndex = buttons.length - 1
  buttons[nextIndex]?.focus()
}

onMounted(() => {
  void nextTick(() => searchInput.value?.focus())
})
</script>

<template>
  <div
    ref="root"
    class="border border-line-strong bg-section p-2.5"
    role="group"
    :aria-label="title"
    @keydown="onKeydown"
  >
    <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
      <p class="text-[12px] font-medium text-ink">{{ title }}</p>
      <button type="button" class="admin-icon-btn h-8 w-8" aria-label="Cerrar selector de bloques" @click="emit('close')"><UiIcon name="x" :size="12" /></button>
    </div>
    <label class="mb-2 block">
      <span class="sr-only">Buscar tipo de bloque</span>
      <span class="relative block">
        <UiIcon name="search" :size="14" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
        <input
          ref="searchInput"
          v-model="query"
          type="search"
          class="admin-control w-full pl-8 text-[13px]"
          :placeholder="searchPlaceholder"
          autocomplete="off"
          @keydown.enter.prevent="activeType && emit('pick', activeType)"
        />
      </span>
    </label>
    <div class="max-h-[min(50dvh,26rem)] space-y-3 overflow-y-auto pr-0.5">
      <section v-for="group in groups" :key="group.title">
        <p class="mb-1.5 font-mono text-[11px] uppercase tracking-[0.1em] text-muted">{{ group.title }}</p>
        <div class="grid grid-cols-[repeat(auto-fit,minmax(min(10rem,100%),1fr))] gap-1.5">
          <button
            v-for="type in group.types"
            :key="type"
            data-block-option
            :data-block-type="type"
            type="button"
            class="admin-subpanel flex min-h-11 items-start gap-2.5 p-2.5 text-left transition hover:border-soft/60 focus-visible:border-soft disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:border-line"
            :disabled="disabled.includes(type)"
            :tabindex="activeType === type ? 0 : -1"
            @focus="activeType = type"
            @click="emit('pick', type)"
          >
            <UiIcon :name="blockMeta[type].icon" :size="16" class="mt-0.5 shrink-0 text-soft" />
            <span class="min-w-0">
              <span class="block text-[12px] font-semibold text-ink">{{ blockMeta[type].label }}</span>
              <span class="mt-0.5 block text-[12px] leading-snug text-muted">{{ blockMeta[type].hint }}</span>
            </span>
          </button>
        </div>
      </section>
      <p v-if="!filteredTypes.length" class="border border-dashed border-line p-3 text-center text-[12px] text-muted">
        Ningún bloque coincide con «{{ query.trim() }}».
      </p>
    </div>
    <p class="mt-2 border-t border-line pt-2 font-mono text-[11px] uppercase tracking-[0.06em] text-muted">
      ↑↓ mover · Enter elegir · Esc cerrar
    </p>
  </div>
</template>
