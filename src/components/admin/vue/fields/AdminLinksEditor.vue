<script setup lang="ts">
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { languageLabel, useAdminLocale } from '@/components/admin/lib/locale'

const links = defineModel<Record<string, any>[]>('links', { default: () => [] })
const props = defineProps<{
  errorFor: (path: string) => string
  prefix: string
}>()

const { locale } = useAdminLocale()

function update(next: Record<string, any>[]) {
  links.value = next
}

function patchLink(index: number, patch: Record<string, any>) {
  update(links.value.map((link, itemIndex) => itemIndex === index ? { ...link, ...patch } : link))
}

function add() {
  update([...links.value, { href: '', label: { es: '', en: '' } }])
}

function remove(index: number) {
  update(links.value.filter((_, itemIndex) => itemIndex !== index))
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= links.value.length) return
  const next = [...links.value]
  const [link] = next.splice(index, 1)
  next.splice(target, 0, link!)
  update(next)
}

function setHref(index: number, value: string) {
  patchLink(index, { href: value })
}

function setLabel(index: number, value: string) {
  const link = links.value[index]
  if (!link) return
  const label = link.label && typeof link.label === 'object' && !Array.isArray(link.label)
    ? link.label
    : { es: '', en: '' }
  patchLink(index, { label: { ...label, [locale.value]: value } })
}
</script>

<template>
  <div class="space-y-2">
    <div v-for="(link, index) in links" :key="index" class="admin-subpanel p-3">
      <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span class="admin-section-label">Enlace {{ String(index + 1).padStart(2, '0') }}</span>
        <div class="flex items-center gap-0.5">
          <button
            type="button"
            class="admin-icon-btn"
            :disabled="index === 0"
            :aria-label="`Mover enlace ${index + 1} arriba`"
            title="Mover arriba"
            @click="move(index, -1)"
          >
            <UiIcon name="arrow-up" :size="12" />
          </button>
          <button
            type="button"
            class="admin-icon-btn"
            :disabled="index === links.length - 1"
            :aria-label="`Mover enlace ${index + 1} abajo`"
            title="Mover abajo"
            @click="move(index, 1)"
          >
            <UiIcon name="arrow-down" :size="12" />
          </button>
          <button type="button" class="admin-icon-btn" :aria-label="`Eliminar enlace ${index + 1}`" title="Eliminar enlace" @click="remove(index)">
            <UiIcon name="trash" :size="12" />
          </button>
        </div>
      </div>
      <div class="admin-pair">
        <AdminField label="URL https" required :error="errorFor(`${prefix}.${index}.href`)">
          <AdminText
            :model-value="link.href ?? ''"
            mono
            placeholder="https://…"
            :invalid="Boolean(errorFor(`${prefix}.${index}.href`))"
            @update:model-value="setHref(index, String($event))"
          />
        </AdminField>
        <AdminField :label="`Etiqueta · ${languageLabel(locale)}`" required :error="errorFor(`${prefix}.${index}.label.${locale}`)">
          <AdminText
            :model-value="link.label?.[locale] ?? ''"
            :invalid="Boolean(errorFor(`${prefix}.${index}.label.${locale}`))"
            @update:model-value="setLabel(index, String($event))"
          />
        </AdminField>
      </div>
    </div>
    <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="links.length >= 20" @click="add"><UiIcon name="plus" :size="12" /> Añadir enlace</button>
    <p v-if="errorFor(prefix)" class="text-[12px] text-danger">{{ errorFor(prefix) }}</p>
  </div>
</template>
