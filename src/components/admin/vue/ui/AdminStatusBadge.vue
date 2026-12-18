<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(defineProps<{
  label: string
  tone?: 'live' | 'pending' | 'draft' | 'muted' | 'danger' | 'info'
  dot?: boolean
}>(), { tone: 'muted', dot: true })

const classes = computed(() => ({
  live: 'border-status/45 bg-status/[0.06] text-[color:var(--admin-status-ink)]',
  pending: 'border-soft/40 bg-soft/[0.05] text-soft',
  draft: 'border-line text-muted',
  muted: 'border-line text-muted',
  danger: 'border-danger/45 bg-danger/[0.05] text-danger',
  info: 'border-line-strong text-[color:var(--admin-icon-ink)]',
}[props.tone]))

const dotClass = computed(() => ({
  live: 'bg-status',
  pending: 'bg-soft',
  draft: 'bg-muted/70',
  muted: 'bg-muted/70',
  danger: 'bg-danger',
  info: 'bg-icon',
}[props.tone]))
</script>

<template>
  <span class="inline-flex shrink-0 items-center gap-1.5 border px-2 py-1 font-mono text-[11px] font-medium uppercase leading-none tracking-[0.08em]" :class="classes">
    <span v-if="dot" class="h-1 w-1 shrink-0 rounded-full" :class="dotClass" aria-hidden="true" />
    {{ label }}
  </span>
</template>
