<script setup lang="ts">
import { computed } from 'vue'
import type { Locale } from '@/data/content'

const props = defineProps<{ data: Record<string, any>; locale: Locale }>()
const identity = computed(() => props.data.identity ?? {})
const contact = computed(() => props.data.contact ?? {})
const location = computed(() => props.data.location ?? {})
const author = computed(() => props.data.author ?? {})
const footer = computed(() => props.data.footer ?? {})
const seo = computed(() => props.data.seo ?? {})
const text = (value: unknown) => (typeof value === 'string' ? value : '')
const localized = (value: any) => text(value?.[props.locale]) || text(value?.es)
const socials = computed(() => (Array.isArray(contact.value.socials) ? contact.value.socials : []))
</script>

<template>
  <div class="space-y-4 p-4">
    <div class="border border-line bg-page p-5">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-soft">Identidad</p>
      <p class="mt-2 font-display text-[26px] font-bold leading-tight text-ink">{{ text(identity.alternateName) || 'Alias' }}</p>
      <p class="mt-1 text-[14px] text-ink/80">{{ text(identity.personName) || 'Nombre' }}</p>
      <p class="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ text(identity.role) || 'Rol' }}</p>
      <p class="mt-2 text-[12px] leading-relaxed text-muted">{{ localized(identity.availability) }}</p>
    </div>

    <div class="border border-line bg-page p-5">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-soft">Contacto</p>
      <p class="mt-2 break-all text-[13px] text-ink">{{ text(contact.email) }}</p>
      <p class="mt-1 text-[13px] text-muted">{{ text(contact.phone) }}</p>
      <p class="mt-1 text-[13px] text-muted">{{ localized(location.label) }} · {{ text(location.timezone) }}</p>
      <div class="mt-3 flex flex-wrap gap-2">
        <span v-for="social in socials" :key="social.href" class="border border-line px-2 py-1 font-mono text-[10px] text-muted">{{ social.label }}</span>
      </div>
    </div>

    <div class="border border-line bg-page p-5">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-soft">Autor de artículos</p>
      <p class="mt-2 font-display text-[17px] font-semibold text-ink">{{ text(author.name) || 'Autor' }} <span class="text-muted">({{ text(author.initials) || '··' }})</span></p>
      <p class="mt-1 text-[12px] leading-relaxed text-muted">{{ localized(author.note) }}</p>
    </div>

    <div class="border border-line bg-page p-5">
      <p class="font-mono text-[10px] uppercase tracking-[0.12em] text-soft">Pie de página</p>
      <p class="mt-2 text-[12px] leading-relaxed text-muted">{{ localized(footer.tagline) }}</p>
      <p class="mt-2 font-mono text-[10px] uppercase tracking-[0.08em] text-muted">{{ text(footer.meta) }}</p>
      <p class="mt-2 text-[12px] text-muted">{{ localized(footer.copyright) }}</p>
    </div>

    <div class="border border-line bg-page p-5">
      <p class="font-mono text-[11px] uppercase tracking-[0.12em] text-soft">Vista en buscadores y redes</p>
      <div class="mt-3 border border-line bg-section p-4">
        <p class="break-all text-[12px] text-muted">{{ text(identity.alternateName) || 'Alias' }} · portfolio</p>
        <p class="mt-1 font-display text-[17px] font-semibold leading-snug text-soft">{{ localized(seo.title) || 'Título del sitio' }}</p>
        <p class="mt-1 text-[12px] leading-relaxed text-muted">{{ localized(seo.description) || 'Descripción del sitio' }}</p>
      </div>
      <p class="mt-3 border-t border-line pt-3 text-[12px] leading-relaxed text-muted">
        Texto alternativo de la imagen social: {{ localized(seo.ogImageAlt) || 'Sin definir' }}
      </p>
    </div>
  </div>
</template>
