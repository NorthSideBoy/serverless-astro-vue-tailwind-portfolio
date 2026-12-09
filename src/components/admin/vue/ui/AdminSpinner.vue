<script setup lang="ts">
import { RotateLoader } from 'vue-spinner'
import 'vue-spinner/style.css'

withDefaults(defineProps<{ small?: boolean; onPrimary?: boolean }>(), { small: false, onPrimary: false })
</script>

<template>
  <span class="admin-spinner inline-flex shrink-0 items-center justify-center" :class="small ? 'admin-spinner--small' : ''" aria-hidden="true">
    <RotateLoader :color="onPrimary ? 'var(--c-on-action)' : 'var(--c-soft)'" :size="small ? '7px' : '12px'" radius="0" margin="0" />
  </span>
</template>

<style scoped>
.admin-spinner {
  width: 4rem;
  height: 2rem;
}

.admin-spinner--small {
  width: 2rem;
  height: 1.25rem;
}

.admin-spinner :deep(.v-spinner .v-rotate2) { left: -22px; }
.admin-spinner :deep(.v-spinner .v-rotate3) { left: 22px; }
.admin-spinner--small :deep(.v-spinner .v-rotate2) { left: -11px; }
.admin-spinner--small :deep(.v-spinner .v-rotate3) { left: 11px; }

@media (prefers-reduced-motion: reduce) {
  .admin-spinner :deep(.v-spinner .v-rotate1) {
    animation: none;
    -webkit-animation: none;
  }
}
</style>
