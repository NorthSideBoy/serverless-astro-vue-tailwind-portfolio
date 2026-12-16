<script setup lang="ts">
import { useId } from 'vue'
import AdminRequirementBadge from '../fields/AdminRequirementBadge.vue'

withDefaults(defineProps<{
  title: string
  removeLabel?: string
  required?: boolean
  removable?: boolean
}>(), {
  removeLabel: '',
  required: false,
  removable: true,
})

const emit = defineEmits<{ remove: [] }>()
const titleId = useId()
</script>

<template>
  <section class="admin-detail-block" :aria-labelledby="titleId" data-detail-block>
    <header class="admin-detail-block__header">
      <h4 :id="titleId" class="admin-detail-block__title">
        <span>{{ title }}</span>
        <AdminRequirementBadge v-if="required" requirement="required" />
      </h4>
      <button
        v-if="removable"
        type="button"
        class="admin-btn admin-btn--quiet admin-btn--sm admin-detail-block__remove"
        :aria-label="removeLabel || `Quitar ${title.toLowerCase()}`"
        @click="emit('remove')"
      >
        Quitar
      </button>
    </header>
    <div class="admin-detail-block__body">
      <slot />
    </div>
  </section>
</template>
