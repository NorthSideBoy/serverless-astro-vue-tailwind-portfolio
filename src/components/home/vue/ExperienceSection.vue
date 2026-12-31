<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import RichInline from '@/components/ui/vue/RichInline.vue'
import { computed } from 'vue'
import { content, type Locale } from '@/data/content'
import type { ExperienceEntry } from '@/data/schemas/experience'
import type { Project } from '@/data/projects'
import type { Testimonial } from '@/data/testimonials'
import type { SiteSections } from '@/data/schemas/siteSection'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import UiIcon from '@/components/ui/vue/UiIcon.vue'
import ExperienceEntryView from './ExperienceEntryView.vue'
import { provideTechnologyCatalog, type ReferenceTechnology } from '@/composables/useTechnologyCatalog'

const props = defineProps<{
  locale: Locale
  entries: ExperienceEntry[]
  technologies: readonly ReferenceTechnology[]
  projects: Project[]
  reviews: Testimonial[]
  section: SiteSections['experience']
}>()
provideTechnologyCatalog(() => props.technologies)
const latestEntryId = computed(() => {
  const latest = props.entries.reduce<ExperienceEntry | null>(
    (current, entry) => (!current || entry.startMonth > current.startMonth ? entry : current),
    null,
  )
  return latest?.id ?? null
})
const copy = computed(() => content[props.locale])
const cv = computed(() => props.section[props.locale])
const cvUrl = computed(() => cv.value.cvFile?.trim() ?? '')
const cvFileName = computed(() => {
  const segment = cvUrl.value.split(/[?#]/)[0]?.split('/').pop()
  return segment || 'cv.pdf'
})
</script>

<template>
  <section
    id="experience"
    class="dot-field dot-field--quiet dot-field--echo dot-field--body section-pad relative overflow-hidden border-t border-line bg-section"
    aria-labelledby="experience-title"
  >
    <span class="dot-extra" aria-hidden="true" />
    <span class="dot-extra" style="--dot-extra-top: 20%; --dot-extra-focus: 0% 50%; --dot-extra-height: 640px; --dot-field-strength: 60%" aria-hidden="true" />
    <div class="shell relative">
      <SectionHeader
        :locale="locale"
        :seal="sectionSeals.experience"
        :eyebrow="section[locale].eyebrow"
        :title="section[locale].title"
        :lead="section[locale].lead"
        title-id="experience-title"
        signal
      />
      <div class="experience-record border-t border-line">
        <ExperienceEntryView
          v-for="(entry, index) in entries"
          :key="entry.id"
          :entry="entry"
          :projects="projects"
          :reviews="reviews"
          :locale="locale"
          :latest-entry-id="latestEntryId"
          :index="index"
        />
      </div>
      <p v-if="section[locale].closing?.length" class="type-copy mt-8 max-w-[68ch] text-muted"><RichInline :nodes="section[locale].closing!" :locale="locale" /></p>
      <div v-if="!cv.hidden?.includes('cv')" class="mt-10 flex justify-center @md:mt-12">
        <a
          v-if="cvUrl"
          :href="cvUrl"
          :download="cvFileName"
          target="_blank"
          rel="noopener"
          type="application/pdf"
          class="btn-primary w-full max-w-[280px] @sm:w-auto @sm:min-w-[220px]"
          ><UiIcon name="download" :size="15" />{{ cv.cvAction || copy.experience.downloadCv }}</a>
        <button
          v-else
          type="button"
          disabled
          class="btn-primary w-full max-w-[280px] @sm:w-auto @sm:min-w-[220px]"
          ><UiIcon name="download" :size="15" />{{ cv.cvAction || copy.experience.downloadCv }}</button>
      </div>
    </div>
  </section>
</template>
