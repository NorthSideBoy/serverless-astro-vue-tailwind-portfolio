<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref } from 'vue'

const props = defineProps<{ sections: Record<string, string> }>()

const activeId = ref('')
const nav = ref<HTMLElement | null>(null)
let scroller: HTMLElement | null = null
let frame = 0

function sectionIds(): string[] {
  return Object.keys(props.sections)
}

function updateActive() {
  const ids = sectionIds()
  const elements = ids
    .map((id) => document.getElementById(id))
    .filter((element): element is HTMLElement => Boolean(element))
  if (!elements.length) return

  const rootTop = scroller?.getBoundingClientRect().top ?? 0
  let current = elements[0]!.id
  for (const element of elements) {
    if (element.getBoundingClientRect().top - rootTop <= 180) current = element.id
  }
  if (scroller && scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 4) {
    current = elements[elements.length - 1]!.id
  }
  activeId.value = current
}

function scheduleUpdate() {
  if (frame) return
  frame = window.requestAnimationFrame(() => {
    frame = 0
    updateActive()
  })
}

function jump(id: string) {
  const section = document.getElementById(id)
  activeId.value = id
  section?.focus({ preventScroll: true })
  section?.scrollIntoView({ block: 'start', behavior: 'instant' })
}

onMounted(() => {
  scroller = nav.value?.closest<HTMLElement>('.admin-scroll') ?? null
  scroller?.addEventListener('scroll', scheduleUpdate, { passive: true })
  window.addEventListener('resize', scheduleUpdate, { passive: true })
  void nextTick(updateActive)
})

onBeforeUnmount(() => {
  scroller?.removeEventListener('scroll', scheduleUpdate)
  window.removeEventListener('resize', scheduleUpdate)
  if (frame) window.cancelAnimationFrame(frame)
})
</script>

<template>
  <nav ref="nav" aria-label="Ir a una sección del documento" class="admin-section-links mb-3 flex flex-wrap gap-x-3 gap-y-1 sm:gap-x-4">
    <button
      v-for="(label, id) in sections"
      :key="id"
      type="button"
      class="min-h-8 cursor-pointer border-b-2 px-0.5 pb-1 text-[13px] font-medium transition-colors"
      :class="activeId === id ? 'border-soft text-ink' : 'border-transparent text-muted hover:text-ink'"
      :aria-current="activeId === id ? 'true' : undefined"
      :aria-controls="id"
      @click="jump(id)"
    >{{ label }}</button>
  </nav>
</template>
