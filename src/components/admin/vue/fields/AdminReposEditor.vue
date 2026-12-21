<script setup lang="ts">
import AdminField from './AdminField.vue'
import AdminText from './AdminText.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'

const props = defineProps<{
  errorFor: (path: string) => string
  prefix: string
}>()
const repos = defineModel<Record<string, any>[]>('repos', { default: () => [] })

function update(next: Record<string, any>[]) {
  repos.value = next
}

function add() {
  update([...repos.value, { name: '', href: '' }])
}

function remove(index: number) {
  update(repos.value.filter((_, itemIndex) => itemIndex !== index))
}

function move(index: number, direction: -1 | 1) {
  const target = index + direction
  if (target < 0 || target >= repos.value.length) return
  const next = [...repos.value]
  const [repo] = next.splice(index, 1)
  next.splice(target, 0, repo!)
  update(next)
}

function setField(index: number, key: 'name' | 'href', value: string) {
  update(repos.value.map((repo, itemIndex) => itemIndex === index ? { ...repo, [key]: value } : repo))
}
</script>

<template>
  <div class="space-y-2">
    <div v-for="(repo, index) in repos" :key="index" class="admin-subpanel p-3">
      <div class="mb-2 flex flex-wrap items-center justify-between gap-2">
        <span class="admin-section-label">Repositorio {{ String(index + 1).padStart(2, '0') }}</span>
        <div class="flex items-center gap-0.5">
          <button
            type="button"
            class="admin-icon-btn"
            :disabled="index === 0"
            :aria-label="`Mover repositorio ${index + 1} arriba`"
            title="Mover arriba"
            @click="move(index, -1)"
          >
            <UiIcon name="arrow-up" :size="12" />
          </button>
          <button
            type="button"
            class="admin-icon-btn"
            :disabled="index === repos.length - 1"
            :aria-label="`Mover repositorio ${index + 1} abajo`"
            title="Mover abajo"
            @click="move(index, 1)"
          >
            <UiIcon name="arrow-down" :size="12" />
          </button>
          <button type="button" class="admin-icon-btn" :aria-label="`Eliminar repositorio ${index + 1}`" title="Eliminar repositorio" @click="remove(index)">
            <UiIcon name="trash" :size="12" />
          </button>
        </div>
      </div>
      <div class="admin-pair">
        <AdminField label="Nombre" required :error="errorFor(`${prefix}.${index}.name`)">
          <AdminText
            :model-value="repo.name ?? ''"
            mono
            placeholder="usuario/repositorio"
            :invalid="Boolean(errorFor(`${prefix}.${index}.name`))"
            @update:model-value="setField(index, 'name', String($event))"
          />
        </AdminField>
        <AdminField label="URL https" required :error="errorFor(`${prefix}.${index}.href`)">
          <AdminText
            :model-value="repo.href ?? ''"
            mono
            placeholder="https://github.com/…"
            :invalid="Boolean(errorFor(`${prefix}.${index}.href`))"
            @update:model-value="setField(index, 'href', String($event))"
          />
        </AdminField>
      </div>
    </div>
    <button type="button" class="admin-btn admin-btn--ghost admin-btn--sm" :disabled="repos.length >= 50" @click="add"><UiIcon name="plus" :size="12" /> Añadir repositorio</button>
    <p v-if="errorFor(prefix)" class="text-[12px] text-danger">{{ errorFor(prefix) }}</p>
  </div>
</template>
