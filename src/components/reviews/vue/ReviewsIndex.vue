<script setup lang="ts">
import { computed } from 'vue'
import { usePreferences } from '@/composables/usePreferences'
import { reviewAnchor } from '@/data/anchors'
import { reviewRatingSummary } from '@/data/reviews'
import type { ReviewExperience, ReviewProject, Testimonial } from '@/data/testimonials'
import type { SiteSections } from '@/data/schemas/siteSection'
import { sectionSeals } from '@/data/sections/presentation'
import SectionIndexIntro from '@/components/ui/vue/SectionIndexIntro.vue'
import ReviewCard from '@/components/reviews/vue/ReviewCard.vue'
import ReviewInvite from '@/components/reviews/vue/ReviewInvite.vue'
import RatingStars from '@/components/reviews/vue/RatingStars.vue'

type ReviewsIndexCopy = NonNullable<SiteSections['reviews']['es']['index']>

const props = defineProps<{
  reviews: Testimonial[]
  experiences: ReviewExperience[]
  projects: ReviewProject[]
  section: SiteSections['reviews']
  index: ReviewsIndexCopy
}>()

const { copy, locale } = usePreferences()
const featuredIndex = computed(() => (props.reviews.length === 2 ? -1 : 0))
const closingSpans = computed(() => {
  const rest = props.reviews.length - (featuredIndex.value === 0 ? 1 : 0)
  return rest % 2 === 1
})
const summary = computed(() => reviewRatingSummary(props.reviews))
const averageLabel = computed(() => {
  if (!summary.value) return ''
  return new Intl.NumberFormat(locale.value === 'es' ? 'es-VE' : 'en-US', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(summary.value.average)
})
const summaryLabel = computed(() =>
  summary.value
    ? `${averageLabel.value} / 5 · ${summary.value.count} ${copy.value.reviews.index.ratingSummary}`
    : '',
)
const reviewCountLabel = computed(() =>
  props.reviews.length === 1
    ? copy.value.reviews.index.countLabelSingle
    : copy.value.reviews.index.countLabel,
)
</script>

<template>
  <main id="main" class="@container">
    <SectionIndexIntro
      :locale="locale"
      :index="index"
      :seal="sectionSeals.reviews"
      :back-label="copy.reviews.index.back"
    />
    <section class="page-content-pad bg-section">
      <div class="shell">
        <p class="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
          {{ reviews.length }} {{ reviewCountLabel }}
        </p>

        <div
          v-if="summary"
          class="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 border border-line bg-panel/10 px-4 py-3"
        >
          <RatingStars
            :rating="Math.round(summary.average)"
            :label="summaryLabel"
            :size="16"
          />
          <p class="font-display text-[18px] font-semibold tracking-[-0.01em] text-ink">
            {{ averageLabel }} / 5
          </p>
          <p class="type-support text-muted">
            {{ summary.count }} {{ copy.reviews.index.ratingSummary }}
          </p>
        </div>
        <div
          v-if="reviews.length"
          id="reviews-list"
          class="mt-8 grid gap-4 @md:grid-cols-2 @md:gap-5"
        >
          <ReviewCard
            v-for="(review, index) in reviews"
            :id="reviewAnchor(review.anchorId)"
            :key="review.anchorId"
            :review="review"
            :experiences="experiences"
            :projects="projects"
            :featured="index === featuredIndex"
            :class="[
              index === featuredIndex ? '@md:col-span-2' : '',
              reviews.length === 1 ? 'mx-auto w-full max-w-[980px]' : '',
              closingSpans && index === reviews.length - 1 ? '@md:col-span-2' : '',
            ]"
          />
        </div>

        <ReviewInvite v-else variant="empty" :overrides="section[locale]" />

        <ReviewInvite v-if="reviews.length" variant="footer" :overrides="section[locale]" />
      </div>
    </section>
  </main>
</template>
