<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import RichInline from '@/components/ui/vue/RichInline.vue'
import type { Locale } from '@/data/content'
import type { EducationEntry } from '@/data/schemas/education'
import type { SiteSections } from '@/data/schemas/siteSection'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import EducationItemView from './EducationItemView.vue'

const { locale, items, section } = defineProps<{
  locale: Locale
  items: EducationEntry[]
  section: SiteSections['education']
}>()
</script>

<template>
  <section
    id="education"
    class="dot-field dot-field--mark relative overflow-hidden section-pad bg-section"
    aria-labelledby="education-title"
  >
    <div class="shell">
      <SectionHeader
        :locale="locale"
        :seal="sectionSeals.education"
        :eyebrow="section[locale].eyebrow"
        :title="section[locale].title"
        :lead="section[locale].lead"
        title-id="education-title"
      />
      <div class="border-t border-line">
        <EducationItemView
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
