<script setup lang="ts">
import { sectionSeals } from '@/data/sections/presentation'
import { computed } from 'vue'
import { usePreferences } from '@/composables/usePreferences'
import { RouterLink } from '@/router/astroRouter'
import { reviewAnchor } from '@/data/anchors'
import type { ReviewExperience, ReviewProject, Testimonial } from '@/data/testimonials'
import type { SiteSections } from '@/data/schemas/siteSection'
import SectionHeader from '@/components/ui/vue/SectionHeader.vue'
import ReviewCard from '@/components/reviews/vue/ReviewCard.vue'
import ReviewInvite from '@/components/reviews/vue/ReviewInvite.vue'

const { copy, locale } = usePreferences()
const props = defineProps<{
  items: Testimonial[]
  experiences: ReviewExperience[]
  projects: ReviewProject[]
  section: SiteSections['reviews']
}>()

const homeLimit = 5
const visibleReviews = computed(() => props.items.slice(0, homeLimit))
const hasMoreReviews = computed(() => props.items.length > homeLimit)

// A lone review can carry the section; two reviews read best as a pair; three
// or more get one lead testimony and a calmer comparison grid below it.
const featuredIndex = computed(() => (visibleReviews.value.length === 2 ? -1 : 0))
const closingSpans = computed(() => {
  const rest = visibleReviews.value.length - (featuredIndex.value === 0 ? 1 : 0)
  return rest % 2 === 1
})
</script>

<template>
  <section
    id="testimonials"
    class="dot-field dot-field--quiet dot-field--body section-pad relative overflow-hidden border-y border-line bg-page"
    aria-labelledby="testimonials-title"
  >
    <span class="dot-extra" style="--dot-extra-focus: 0% 50%; --dot-extra-top: 62%; --dot-extra-height: 520px" aria-hidden="true" />
    <div class="shell relative">
      <SectionHeader
        :locale="locale"
        :seal="sectionSeals.reviews"
        :eyebrow="section[locale].eyebrow"
        :title="section[locale].title"
        :lead="section[locale].lead"
        title-id="testimonials-title"
      />

      <div
        v-if="visibleReviews.length"
        id="reviews-list"
        class="grid gap-4 @md:grid-cols-2 @md:gap-5"
      >
        <ReviewCard
          v-for="(review, index) in visibleReviews"
          :id="reviewAnchor(review.anchorId)"
          :key="review.anchorId"
          :review="review"
          :experiences="experiences"
          :projects="projects"
          :featured="index === featuredIndex"
          :class="[
            index === featuredIndex ? '@md:col-span-2' : '',
            visibleReviews.length === 1 ? 'mx-auto w-full max-w-[980px]' : '',
            closingSpans && index === visibleReviews.length - 1 ? '@md:col-span-2' : '',
          ]"
        />
      </div>

      <ReviewInvite v-else variant="empty" :overrides="section[locale]" />

      <div v-if="hasMoreReviews" class="mt-8 flex justify-center">
        <RouterLink
          :to="{ name: 'reviews' }"
          class="btn-ghost w-full @sm:w-auto"
        >
          {{ copy.testimonials.viewAll }} ({{ items.length }})
        </RouterLink>
      </div>

      <ReviewInvite v-if="visibleReviews.length" variant="footer" :overrides="section[locale]" />
    </div>
  </section>
</template>
