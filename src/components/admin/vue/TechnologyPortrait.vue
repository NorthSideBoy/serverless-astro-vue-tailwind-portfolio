<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'
import { asString, localized } from '@/components/admin/lib/shared'
import { mediaUrl } from '@/components/admin/lib/format'
import TechIcon from '@/components/ui/vue/TechIcon.vue'

const props = withDefaults(defineProps<{
  data: Record<string, any>
  groupName?: string
  locale?: Locale
  compact?: boolean
}>(), { groupName: '', locale: 'es', compact: false })

const name = computed(() => asString(props.data.name).trim() || 'Sin nombre')
const tag = computed(() => localized(props.data.tag)[props.locale].trim())
const monogram = computed(() => name.value.split(/\s+/).slice(0, 2).map((word) => word[0]).join('').slice(0, 2).toUpperCase() || '—')
const inStack = computed(() => props.data.type === 'technology' && Boolean(props.data.stackGroupId))
const placement = computed(() => props.data.type === 'concept' ? 'Concepto' : inStack.value ? 'En el stack' : 'Sin grupo')
const customIcon = computed(() => asString(props.data.customIcon))
const iconKey = computed(() => asString(props.data.icon))
</script>

<template>
  <div class="flex min-w-0 items-center" :class="compact ? 'gap-3' : 'gap-4'">
    <div
      class="grid shrink-0 place-items-center border border-line-strong bg-sunken text-icon"
      :class="compact ? 'h-11 w-11' : 'h-16 w-16'"
      role="img"
      :aria-label="customIcon && inStack ? 'Icono SVG propio' : `Identificador provisional de ${name}`"
    >
      <TechIcon v-if="customIcon && inStack" :name="iconKey || name" :custom-icon="mediaUrl(customIcon)" :size="compact ? 25 : 34" />
      <span v-else class="font-display font-semibold tracking-[-0.03em]" :class="compact ? 'text-[15px]' : 'text-[22px]'">{{ monogram }}</span>
    </div>
    <div class="min-w-0 flex-1">
      <div class="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
        <component :is="compact ? 'span' : 'h3'" class="min-w-0 break-words font-display font-semibold leading-tight text-ink" :class="compact ? 'text-[14px]' : 'text-[21px]'">{{ name }}</component>
        <span v-if="inStack && data.core" class="shrink-0 font-mono text-[11px] uppercase tracking-[0.06em] text-soft">Principal</span>
      </div>
      <p v-if="tag" class="mt-0.5 break-words text-muted" :class="compact ? 'text-[12px]' : 'text-[13px]'">{{ tag }}</p>
      <p class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-muted">
        <span :class="inStack ? 'text-soft' : ''">{{ placement }}</span>
        <template v-if="inStack">
          <span aria-hidden="true">·</span>
          <span class="break-words">{{ groupName || 'Grupo no disponible' }}</span>
        </template>
        <span v-else-if="data.type === 'concept' && !compact">· Etiqueta para proyectos, experiencias e IA</span>
      </p>
      <p v-if="!compact && inStack && !customIcon" class="mt-2 text-[12px] leading-relaxed text-muted">
        {{ iconKey ? `Clave de icono: ${iconKey}. La marca se resuelve al publicar.` : 'Añade una clave de icono o un SVG propio para el stack.' }}
      </p>
    </div>
  </div>
</template>
