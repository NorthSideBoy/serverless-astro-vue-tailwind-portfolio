<script setup lang="ts">
import { nextTick, ref, watch } from 'vue'
import { isMobileViewport } from '@/components/admin/lib/viewport'

const props = withDefaults(defineProps<{
  showDetail: boolean
  heading: string
  listLabel: string
  detailLabel: string
  activeKey?: string | number | null
  focusSelector?: string
}>(), {
  activeKey: null,
  focusSelector: '',
})

const detailPane = ref<HTMLElement | null>(null)

function resetDetailScroll() {
  void nextTick(() => {
    if (detailPane.value) detailPane.value.scrollTop = 0
  })
}

function focusDetailHeading() {
  if (!props.focusSelector || !isMobileViewport()) return
  void nextTick(() => document.querySelector<HTMLElement>(props.focusSelector)?.focus())
}

watch(() => props.activeKey, (key) => {
  resetDetailScroll()
  if (key !== null && key !== undefined) focusDetailHeading()
}, { immediate: true })
</script>

<template>
  <div class="flex min-h-0 flex-1">
    <h1 v-if="showDetail" class="sr-only lg:hidden">{{ heading }}</h1>
    <section
      class="flex min-h-0 w-full shrink-0 flex-col border-line bg-section lg:w-[20rem] lg:border-r xl:w-[22rem] 2xl:w-[24rem]"
      :class="showDetail ? 'hidden lg:flex' : 'flex'"
      :aria-label="listLabel"
    >
      <slot name="list" />
    </section>
    <section
      ref="detailPane"
      class="admin-scroll min-w-0 flex-1 overflow-y-auto"
      :class="showDetail ? 'block' : 'hidden lg:block'"
      :aria-label="detailLabel"
    >
      <slot name="detail" />
    </section>
    <slot name="dialogs" />
  </div>
</template>
