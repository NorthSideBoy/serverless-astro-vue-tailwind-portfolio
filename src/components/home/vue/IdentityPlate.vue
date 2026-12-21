<script setup lang="ts">
import '@/styles/identity-plate.css'
import type { Locale } from '@/data/content'
import type { SiteSettings } from '@/data/schemas/siteSettings'
import IdentityPlateSheet from './IdentityPlateSheet.vue'

defineProps<{ locale: Locale; alt: string; settings: SiteSettings }>()
</script>

<template>
  <div data-identity-stage class="identity-plate-stage hero-mark w-full max-w-[280px] @md:max-w-[320px] @xl:max-w-[400px]">
    <div class="ip-main"><IdentityPlateSheet :locale="locale" :settings="settings" :alt="alt" /></div>
    <div class="ip-ghost ip-ghost--full" aria-hidden="true"><IdentityPlateSheet :locale="locale" :settings="settings" tone="ghost" id-prefix="ip-ghost-full" /></div>
    <div class="ip-ghost ip-ghost--bands" aria-hidden="true"><IdentityPlateSheet :locale="locale" :settings="settings" tone="ghost" id-prefix="ip-ghost-bands" /></div>
  </div>
</template>
