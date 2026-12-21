<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import RichInline from '@/components/ui/vue/RichInline.vue'
import type { Locale } from '@/data/content'
import type { CertificationEntry } from '@/data/schemas/certification'
import type { SiteSections } from '@/data/schemas/siteSection'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import CertificationItemView from './CertificationItemView.vue'

const { locale, items, section } = defineProps<{
  locale: Locale
  items: CertificationEntry[]
  section: SiteSections['certifications']
}>()
</script>

<template>
  <section
    id="certifications"
    class="section-pad border-t border-line bg-section"
    aria-labelledby="certifications-title"
  >
    <div class="shell">
      <SectionHeader
        :locale="locale"
        :seal="sectionSeals.certifications"
        :eyebrow="section[locale].eyebrow"
        :title="section[locale].title"
        :lead="section[locale].lead"
        title-id="certifications-title"
      />
      <div class="border-t border-line">
        <CertificationItemView
          v-for="(item, index) in items"
          :key="item.id"
          :item="item"
          :locale="locale"
          :index="index"
        />
      </div>
      <p v-if="section[locale].closing?.length" class="type-copy mt-8 max-w-[68ch] text-muted"><RichInline :nodes="section[locale].closing!" :locale="locale" /></p>
    </div>
  </section>
</template>
