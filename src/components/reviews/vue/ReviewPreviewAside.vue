<script setup lang="ts">
import { usePreferences } from '@/composables/usePreferences'
import type { ReviewExperience, ReviewProject, Testimonial } from '@/data/testimonials'
import ReviewCard from './ReviewCard.vue'

defineProps<{
  review: Testimonial
  experiences: ReviewExperience[]
  projects: ReviewProject[]
  previewId?: string
  showPending?: boolean
}>()

const { copy } = usePreferences()
</script>

<template>
  <aside :id="previewId" class="lg:sticky lg:top-28 xl:top-36">
    <div class="flex items-baseline justify-between gap-4">
      <p class="mono-label text-soft">{{ copy.reviews.panel.preview.title }}</p>
    </div>
    <p class="type-support mt-2 leading-relaxed text-muted">
      {{ copy.reviews.panel.preview.note }}
    </p>
    <div class="mt-4">
      <ReviewCard
        :review="review"
        :experiences="experiences"
        :projects="projects"
        preview
      />
    </div>
    <p
      v-if="showPending"
      class="mt-4 inline-flex border border-line px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.08em] text-muted"
    >
      {{ copy.reviews.panel.preview.pending }}
    </p>
  </aside>
</template>
