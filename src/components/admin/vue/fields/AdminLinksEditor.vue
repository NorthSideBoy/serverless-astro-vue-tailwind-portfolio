<script setup lang="ts">
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import AdminSelect from './AdminSelect.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import { languageLabel, useAdminLocale } from '@/components/admin/lib/locale'

const props = defineProps<{
  links: Record<string, any>[]
  errorFor: (path: string) => string
  prefix: string
}>()

const { locale } = useAdminLocale()
const kinds = [
  { value: 'code', label: 'Código' },
  { value: 'live', label: 'Demo / producto' },
  { value: 'store', label: 'Tienda' },
]

function add() {
  const primary = props.links.length === 0
  props.links.push({ kind: 'live', href: '', label: { es: '', en: '' }, ...(primary ? { primary: true } : {}) })
}

function remove(index: number) {
  const wasPrimary = props.links[index]?.primary === true
  props.links.splice(index, 1)
  if (wasPrimary && props.links.length) props.links[0]!.primary = true
}

function ensureLabel(link: Record<string, any>) {
  if (!link.label || typeof link.label !== 'object' || Array.isArray(link.label)) link.label = { es: '', en: '' }
  return link.label as { es?: string; en?: string }
}

function setPrimary(index: number) {
  props.links.forEach((link, linkIndex) => {
    if (linkIndex === index) link.primary = true
    else delete link.primary
  })
}

function setLabel(link: Record<string, any>, value: string) {
  ensureLabel(link)[locale.value] = value
}
</script>

<template>
  <div class="space-y-2">
    <div v-for="(link, index) in links" :key="index" class="border border-line bg-page/35 p-3">
      <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span class="admin-section-label">Enlace {{ String(index + 1).padStart(2, '0') }}</span>
        <div class="flex items-center gap-2">
          <label class="flex min-h-6 items-center gap-1.5 text-[12px] text-muted">
            <input type="radio" name="project-primary-link" :checked="link.primary === true" class="h-3.5 w-3.5 accent-[var(--c-action)]" @change="setPrimary(index)" />
            Principal
          </label>
          <button type="button" class="admin-icon-btn" aria-label="Eliminar enlace" @click="remove(index)"><UiIcon name="trash" :size="12" /></button>
        </div>
      </div>
      <div class="grid gap-2 md:grid-cols-[10rem_minmax(0,1fr)]">
        <AdminField label="Tipo" required><AdminSelect :model-value="link.kind ?? 'live'" :options="kinds" @update:model-value="link.kind = $event" /></AdminField>
        <AdminField label="URL https" required :error="errorFor(`${prefix}.${index}.href`)"><AdminText :model-value="link.href ?? ''" mono :invalid="Boolean(errorFor(`${prefix}.${index}.href`))" @update:model-value="link.href = String($event)" /></AdminField>
      </div>
      <div class="mt-2">
        <AdminField :label="`Etiqueta · ${languageLabel(locale)}`" required :error="errorFor(`${prefix}.${index}.label.${locale}`)">
          <AdminText :model-value="link.label?.[locale] ?? ''" :invalid="Boolean(errorFor(`${prefix}.${index}.label.${locale}`))" @update:model-value="setLabel(link, String($event))" />
        </AdminField>
      </div>
    </div>
    <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="links.length >= 20" @click="add"><UiIcon name="plus" :size="12" /> Añadir enlace</button>
    <p v-if="links.length > 1" class="text-[12px] leading-relaxed text-muted">Con varios enlaces debe haber exactamente uno marcado como principal.</p>
    <p v-if="errorFor(prefix)" class="text-[12px] text-danger">{{ errorFor(prefix) }}</p>
  </div>
</template>
